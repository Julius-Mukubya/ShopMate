<?php

namespace App\Http\Controllers;

use App\Models\StoreMessage;
use App\Models\User;
use App\Services\MessagingService;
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

        $stored = StoreMessage::query()->create([
            'sender_id' => $sender->id,
            'recipient_id' => (int) $validated['recipient_id'],
            'body' => $validated['body'],
        ]);

        // The same message in the conversation both people see under Messages.
        $recipient = User::query()->find((int) $validated['recipient_id']);

        if ($recipient instanceof User && $recipient->id !== $sender->id && ! $recipient->isClosed()) {
            $messages = app(MessagingService::class);
            $message = $messages->send($messages->between($sender, $recipient), $sender, $validated['body']);
            $message->forceFill(['store_message_id' => $stored->id])->save();
        }

        return back()->with('success', 'Message sent.');
    }
}
