<?php

namespace App\Services\Blog;

/**
 * Works on the article body saved by the dashboard editor (a TipTap JSON document).
 */
class BlogContent
{
    /** Uploaded blog images are stored and referenced by this path, never by full URL. */
    public const IMAGE_PATH = '/^blog\/[A-Za-z0-9]+\.(jpe?g|png|webp|gif)$/';

    private const NODES = [
        'doc', 'paragraph', 'heading', 'bulletList', 'orderedList', 'listItem',
        'blockquote', 'horizontalRule', 'hardBreak', 'image', 'text',
    ];

    private const MARKS = ['bold', 'italic', 'underline', 'strike', 'link'];

    /** Keeps only the node types, marks and attributes the website knows how to show. */
    public function clean(array $node): ?array
    {
        $type = $node['type'] ?? null;
        if (!in_array($type, self::NODES, true)) {
            return null;
        }

        if ($type === 'text') {
            $text = $node['text'] ?? null;
            if (!is_string($text) || $text === '') {
                return null;
            }
            $marks = $this->cleanMarks($node['marks'] ?? []);

            return ['type' => 'text', 'text' => $text] + ($marks ? ['marks' => $marks] : []);
        }

        $attrs = is_array($node['attrs'] ?? null) ? $node['attrs'] : [];
        $clean = ['type' => $type];

        if ($type === 'image') {
            $src = $attrs['src'] ?? null;
            if (!is_string($src) || !preg_match(self::IMAGE_PATH, $src)) {
                return null;
            }
            $alt = is_string($attrs['alt'] ?? null) ? mb_substr($attrs['alt'], 0, 190) : '';

            return $clean + ['attrs' => ['src' => $src, 'alt' => $alt]];
        }

        if ($type === 'heading') {
            // The article title is the page's only h1.
            $clean['attrs'] = ['level' => ($attrs['level'] ?? 2) === 3 ? 3 : 2];
        }

        if ($type === 'orderedList') {
            $clean['attrs'] = ['start' => max(1, (int) ($attrs['start'] ?? 1))];
        }

        $children = is_array($node['content'] ?? null) ? $node['content'] : [];
        $children = array_values(array_filter(array_map(
            fn ($child) => is_array($child) ? $this->clean($child) : null,
            $children,
        )));

        return $clean + ($children ? ['content' => $children] : []);
    }

    /** The article as one line of plain text. */
    public function text(array $node): string
    {
        return trim(preg_replace('/\s+/u', ' ', $this->collectText($node)));
    }

    public function isEmpty(array $node): bool
    {
        return $this->text($node) === '' && !$this->hasImage($node);
    }

    private function collectText(array $node): string
    {
        if ($node['type'] === 'text') {
            return $node['text'];
        }

        $text = implode('', array_map(fn ($child) => $this->collectText($child), $node['content'] ?? []));

        // Separate blocks so their words don't run together.
        return $text . ' ';
    }

    private function hasImage(array $node): bool
    {
        if ($node['type'] === 'image') {
            return true;
        }
        foreach ($node['content'] ?? [] as $child) {
            if ($this->hasImage($child)) {
                return true;
            }
        }

        return false;
    }

    private function cleanMarks(mixed $marks): array
    {
        $clean = [];
        foreach (is_array($marks) ? $marks : [] as $mark) {
            $type = is_array($mark) ? ($mark['type'] ?? null) : null;
            if (!in_array($type, self::MARKS, true)) {
                continue;
            }
            if ($type !== 'link') {
                $clean[] = ['type' => $type];
                continue;
            }
            $href = $mark['attrs']['href'] ?? null;
            // Web, email and phone links, or links inside the website; never javascript: and the like.
            if (is_string($href) && preg_match('~^(https?://|mailto:|tel:|/(?!/)|#)~i', $href)) {
                $clean[] = ['type' => 'link', 'attrs' => ['href' => $href]];
            }
        }

        return $clean;
    }
}
