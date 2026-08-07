<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Job;
use App\Models\User;
use App\Models\Earning;
use App\Models\Expense;
use Google\Analytics\Data\V1beta\Client\BetaAnalyticsDataClient;
use Google\Analytics\Data\V1beta\RunReportRequest;
use Google\Analytics\Data\V1beta\DateRange;
use Google\Analytics\Data\V1beta\Dimension;
use Google\Analytics\Data\V1beta\Metric;
use Google\Analytics\Data\V1beta\FilterExpression;
use Google\Analytics\Data\V1beta\Filter;
use Google\Analytics\Data\V1beta\Filter\StringFilter;
use Google\Analytics\Data\V1beta\OrderBy;
use Google\Analytics\Data\V1beta\OrderBy\DimensionOrderBy;

class AnalyticsController extends Controller
{
    private string $propertyId = '526610092';

    private function gaClient(): BetaAnalyticsDataClient
    {
        return new BetaAnalyticsDataClient([
            'transport' => 'rest',
        ]);
    }

    // ─── BUSINESS ANALYTICS ───────────────────────────────────────────────────

    public function dashboard()
    {
        $totalRevenue  = (float) Job::sum('price');
        $laborCosts    = (float) Earning::sum('amount');
        $materialCosts = (float) Expense::sum('amount');
        $totalExpenses = $laborCosts + $materialCosts;
        $netProfit     = $totalRevenue - $totalExpenses;

        return response()->json([
            'total_revenue'     => number_format($totalRevenue, 2),
            'labor_expenses'    => number_format($laborCosts, 2),
            'material_expenses' => number_format($materialCosts, 2),
            'total_expenses'    => number_format($totalExpenses, 2),
            'net_profit'        => number_format($netProfit, 2),
            'profit_margin'     => $totalRevenue > 0
                ? round(($netProfit / $totalRevenue) * 100, 2) . '%'
                : '0%',
        ]);
    }

    public function employeePerformance($userId)
    {
        $user       = User::findOrFail($userId);
        $recentJobs = $user->jobs()->with(['client'])->latest()->get();
        $revenueSum = $user->jobs()->where('status', 'completed')->sum('price');

        return response()->json([
            'completed_jobs_count' => $user->jobs()->where('status', 'completed')->count(),
            'total_revenue'        => number_format($revenueSum ?? 0, 2),
            'recent_activity'      => $recentJobs,
            'joined_date'          => $user->created_at->format('M d, Y'),
        ]);
    }

    // ─── GOOGLE ANALYTICS ─────────────────────────────────────────────────────

    public function websiteStats()
    {
        try {
            $client    = $this->gaClient();
            $property  = 'properties/' . $this->propertyId;
            $dateRange = new DateRange(['start_date' => '30daysAgo', 'end_date' => 'today']);

            // Users & Sessions
            $usersRequest = new RunReportRequest([
                'property'   => $property,
                'date_ranges' => [$dateRange],
                'metrics'    => [
                    new Metric(['name' => 'totalUsers']),
                    new Metric(['name' => 'sessions']),
                ],
            ]);
            $usersReport = $client->runReport($usersRequest);

            $totalUsers    = 0;
            $totalSessions = 0;
            foreach ($usersReport->getRows() as $row) {
                $totalUsers    = (int) $row->getMetricValues()[0]->getValue();
                $totalSessions = (int) $row->getMetricValues()[1]->getValue();
            }

            // Contact form submissions
            $contactRequest = new RunReportRequest([
                'property'        => $property,
                'date_ranges'      => [$dateRange],
                'dimensions'      => [new Dimension(['name' => 'eventName'])],
                'metrics'         => [new Metric(['name' => 'eventCount'])],
                'dimension_filter' => new FilterExpression([
                    'filter' => new Filter([
                        'field_name'    => 'eventName',
                        'string_filter' => new StringFilter(['value' => 'contact_form_submit']),
                    ]),
                ]),
            ]);
            $contactReport = $client->runReport($contactRequest);

            $contactForms = 0;
            foreach ($contactReport->getRows() as $row) {
                $contactForms = (int) $row->getMetricValues()[0]->getValue();
            }

            // Phone clicks
            $phoneRequest = new RunReportRequest([
                'property'        => $property,
                'date_ranges'      => [$dateRange],
                'dimensions'      => [new Dimension(['name' => 'eventName'])],
                'metrics'         => [new Metric(['name' => 'eventCount'])],
                'dimension_filter' => new FilterExpression([
                    'filter' => new Filter([
                        'field_name'    => 'eventName',
                        'string_filter' => new StringFilter(['value' => 'phone_click']),
                    ]),
                ]),
            ]);
            $phoneReport = $client->runReport($phoneRequest);

            $phoneCalls = 0;
            foreach ($phoneReport->getRows() as $row) {
                $phoneCalls = (int) $row->getMetricValues()[0]->getValue();
            }

            // Daily users last 7 days (chart)
            $chartRequest = new RunReportRequest([
                'property'   => $property,
                'date_ranges' => [new DateRange(['start_date' => '7daysAgo', 'end_date' => 'today'])],
                'dimensions' => [new Dimension(['name' => 'date'])],
                'metrics'    => [new Metric(['name' => 'totalUsers'])],
                'order_bys'   => [new OrderBy([
                    'dimension' => new DimensionOrderBy(['dimension_name' => 'date']),
                ])],
            ]);
            $chartReport = $client->runReport($chartRequest);

            $chart = [];
            foreach ($chartReport->getRows() as $row) {
                $date    = $row->getDimensionValues()[0]->getValue();
                $chart[] = [
                    'date'  => substr($date, 0, 4) . '-' . substr($date, 4, 2) . '-' . substr($date, 6, 2),
                    'users' => (int) $row->getMetricValues()[0]->getValue(),
                ];
            }

            return response()->json([
                'total_users'     => $totalUsers,
                'total_sessions'  => $totalSessions,
                'contact_forms'   => $contactForms,
                'phone_clicks'    => $phoneCalls,
                'conversion_rate' => $totalUsers > 0
                    ? round(($contactForms / $totalUsers) * 100, 2)
                    : 0,
                'chart'           => $chart,
            ]);

        } catch (\Exception $e) {
            \Log::error('Google Analytics Error: ' . $e->getMessage() . ' TRACE: ' . $e->getTraceAsString());
            return response()->json([
                'error' => $e->getMessage(),
            ], 500);
        }
    }
}
