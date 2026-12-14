<?php

namespace App\Http\Middleware;

use Illuminate\Http\Request;
use Illuminate\Notifications\DatabaseNotification;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    /**
     * The root template that's loaded on the first page visit.
     *
     * @see https://inertiajs.com/server-side-setup#root-template
     *
     * @var string
     */
    protected $rootView = 'app';

    /**
     * Determines the current asset version.
     *
     * @see https://inertiajs.com/asset-versioning
     */
    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    /**
     * Define the props that are shared by default.
     *
     * @see https://inertiajs.com/shared-data
     *
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        return [
            ...parent::share($request),
            'name' => config('app.name'),
            'auth' => [
                'user' => $request->user(),
            ],
            'notifications' => function () use ($request): ?array {
                $user = $request->user();

                if ($user === null) {
                    return null;
                }

                return [
                    'unread_count' => $user->unreadNotifications()->count(),
                    'items' => $user->notifications()
                        ->latest()
                        ->limit(10)
                        ->get()
                        ->map(static fn (DatabaseNotification $n): array => [
                            'id' => $n->id,
                            'title' => (string) ($n->data['title'] ?? 'Notifikasi'),
                            'message' => (string) ($n->data['message'] ?? ''),
                            'href' => (string) ($n->data['href'] ?? '#'),
                            'tone' => (string) ($n->data['tone'] ?? 'info'),
                            'read_at' => $n->read_at?->toIso8601String(),
                            'created_at' => $n->created_at?->toIso8601String(),
                        ])
                        ->values()
                        ->all(),
                ];
            },
            'sidebarOpen' => ! $request->hasCookie('sidebar_state') || $request->cookie('sidebar_state') === 'true',
        ];
    }
}
