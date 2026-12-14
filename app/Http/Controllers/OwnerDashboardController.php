<?php

namespace App\Http\Controllers;

use App\Models\FinancialRecord;
use App\Services\OwnerDashboardService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class OwnerDashboardController extends Controller
{
    public function __construct(
        private readonly OwnerDashboardService $ownerDashboardService,
    ) {}

    /**
     * Display the executive business dashboard for Owner/Manager.
     */
    public function __invoke(Request $request): Response
    {
        Gate::authorize('viewAny', FinancialRecord::class);

        $period = $request->string('period', 'this_month')->toString();

        return Inertia::render('staff/dashboard/owner', $this->ownerDashboardService->build($period));
    }
}
