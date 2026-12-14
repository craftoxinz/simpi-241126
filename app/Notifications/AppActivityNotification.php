<?php

namespace App\Notifications;

use Illuminate\Notifications\Notification;

class AppActivityNotification extends Notification
{
    public function __construct(
        public readonly string $activityType,
        public readonly string $title,
        public readonly string $message,
        public readonly string $href,
        public readonly string $tone = 'info',
        public readonly ?string $invoiceNo = null,
    ) {}

    /**
     * @return list<string>
     */
    public function via(object $notifiable): array
    {
        return ['database'];
    }

    /**
     * @return array{
     *     type: string,
     *     title: string,
     *     message: string,
     *     href: string,
     *     tone: string,
     *     invoice_no: string|null,
     * }
     */
    public function toArray(object $notifiable): array
    {
        return [
            'type' => $this->activityType,
            'title' => $this->title,
            'message' => $this->message,
            'href' => $this->href,
            'tone' => $this->tone,
            'invoice_no' => $this->invoiceNo,
        ];
    }
}
