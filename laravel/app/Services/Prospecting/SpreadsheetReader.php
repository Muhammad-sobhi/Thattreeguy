<?php

namespace App\Services\Prospecting;

use RuntimeException;
use SimpleXMLElement;
use ZipArchive;

/**
 * Reads the first sheet of a .xlsx or .csv file into rows of strings.
 * An .xlsx file is a zip of XML documents, so no spreadsheet package is needed.
 */
class SpreadsheetReader
{
    /** @return array<int, array<int, string>> */
    public function read(string $path, string $extension, int $maxRows): array
    {
        return match (strtolower($extension)) {
            'csv', 'txt' => $this->readCsv($path, $maxRows),
            'xlsx'       => $this->readXlsx($path, $maxRows),
            default      => throw new RuntimeException('Unsupported file type. Upload .xlsx or .csv'),
        };
    }

    private function readCsv(string $path, int $maxRows): array
    {
        $rows   = [];
        $handle = fopen($path, 'r');
        while (($row = fgetcsv($handle, 0, ',', '"', '')) !== false && count($rows) < $maxRows) {
            $rows[] = array_map(fn ($cell) => trim((string) $cell, " \t\n\r\0\x0B\xEF\xBB\xBF"), $row);
        }
        fclose($handle);

        return $rows;
    }

    private function readXlsx(string $path, int $maxRows): array
    {
        if (!class_exists(ZipArchive::class)) {
            throw new RuntimeException('Excel files are not supported on this server. Save the sheet as .csv and upload it again');
        }

        $zip = new ZipArchive();
        if ($zip->open($path) !== true) {
            throw new RuntimeException('Could not open the Excel file');
        }

        try {
            $shared = [];
            if (($xml = $zip->getFromName('xl/sharedStrings.xml')) !== false) {
                foreach ($this->xml($xml)->si as $si) {
                    $shared[] = $this->cellText($si);
                }
            }

            $sheetXml = $zip->getFromName($this->firstSheetPath($zip));
            if ($sheetXml === false) {
                throw new RuntimeException('The Excel file has no sheets');
            }

            $rows = [];
            foreach ($this->xml($sheetXml)->sheetData->row as $row) {
                if (count($rows) >= $maxRows) {
                    break;
                }
                $cells = [];
                foreach ($row->c as $c) {
                    $type  = (string) $c['t'];
                    $value = match ($type) {
                        's'         => $shared[(int) $c->v] ?? '',
                        'inlineStr' => $this->cellText($c->is),
                        default     => (string) $c->v,
                    };
                    $cells[$this->columnIndex((string) $c['r'], count($cells))] = trim($value);
                }
                if ($cells) {
                    $rows[] = $this->fillGaps($cells);
                }
            }

            return $rows;
        } finally {
            $zip->close();
        }
    }

    private function firstSheetPath(ZipArchive $zip): string
    {
        $workbook = $zip->getFromName('xl/workbook.xml');
        $rels     = $zip->getFromName('xl/_rels/workbook.xml.rels');
        if ($workbook === false || $rels === false) {
            return 'xl/worksheets/sheet1.xml';
        }

        $sheet = $this->xml($workbook)->sheets->sheet[0] ?? null;
        $relId = $sheet?->attributes('http://schemas.openxmlformats.org/officeDocument/2006/relationships')['id'];

        foreach ($this->xml($rels)->Relationship as $rel) {
            if ((string) $rel['Id'] === (string) $relId) {
                $target = ltrim((string) $rel['Target'], '/');

                return str_starts_with($target, 'xl/') ? $target : 'xl/' . $target;
            }
        }

        return 'xl/worksheets/sheet1.xml';
    }

    private function xml(string $content): SimpleXMLElement
    {
        $xml = simplexml_load_string($content, SimpleXMLElement::class, LIBXML_NONET);
        if ($xml === false) {
            throw new RuntimeException('The Excel file is damaged');
        }

        return $xml;
    }

    /** Text of a shared-string or inline-string node, including rich-text runs. */
    private function cellText(?SimpleXMLElement $node): string
    {
        if (!$node) {
            return '';
        }
        if (isset($node->t)) {
            return (string) $node->t;
        }
        $text = '';
        foreach ($node->r as $run) {
            $text .= (string) $run->t;
        }

        return $text;
    }

    /** "C7" → 2 */
    private function columnIndex(string $ref, int $fallback): int
    {
        if (!preg_match('/^([A-Z]+)/', $ref, $m)) {
            return $fallback;
        }
        $index = 0;
        foreach (str_split($m[1]) as $char) {
            $index = $index * 26 + (ord($char) - 64);
        }

        return $index - 1;
    }

    private function fillGaps(array $cells): array
    {
        $row = array_fill(0, max(array_keys($cells)) + 1, '');
        foreach ($cells as $i => $value) {
            $row[$i] = $value;
        }

        return $row;
    }
}
