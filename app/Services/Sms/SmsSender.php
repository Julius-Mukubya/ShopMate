<?php

namespace App\Services\Sms;

interface SmsSender
{
    /** @param string $to A number in international form, e.g. +256772123456. */
    public function send(string $to, string $message): void;
}
