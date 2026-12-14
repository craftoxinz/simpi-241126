<?php

namespace App\Http\Controllers;

use App\Services\AdminDashboardService;
use Inertia\Inertia;
use Inertia\Response;

class AdminDashboardController extends Controller
{
    public function __construct(
        private readonly AdminDashboardService $adminDashboardService,
    ) {}

    /**
     * Display the cross-module supervisory dashboard for Admin.
     */
    public function __invoke(): Response
    {
        return Inertia::render('admin/dashboard', $this->adminDashboardService->build());
    }
}
