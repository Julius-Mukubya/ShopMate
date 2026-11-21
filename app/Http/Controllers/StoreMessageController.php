<?php

namespace App\Http\Controllers;

use App\Models\StoreMessage;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

class StoreMessageController extends Controller
{
    public function store(Request $request): RedirectResponse
    {
        $sender = $request->user();
        abort_unless($sender instanceof User, 403);

        $validated = $request->validate([
            'recipient_id' => ['required', 'integer', 'exists:users,id'],
            'body' => ['required', 'string', 'max:3000'],
        ]);

        StoreMessage::query()->create([
            'sender_id' => $sender->id,
            'recipient_id' => (int) $validated['recipient_id'],
            'body' => $validated['body'],
        ]);

        return back()->with('success', 'Message sent.');
    }
}
