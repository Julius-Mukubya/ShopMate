<?php

namespace App\Http\Controllers;

use App\Location\LocationCapture;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Where a customer was when they allowed their device to share it. The browser asks the person for permission itself;
 * this only receives what the browser then provides. Replies contain the derived area, never coordinates.
 */
class DeviceLocationController extends Controller
{
    public function show(Request $request): JsonResponse
    {
        return response()->json(LocationCapture::status($request));
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'latitude' => ['required', 'numeric', 'between:-90,90'],
            'longitude' => ['required', 'numeric', 'between:-180,180'],
            'accuracy' => ['nullable', 'numeric', 'min:0', 'max:200000'],
        ]);

        $result = LocationCapture::record($request, (float) $data['latitude'], (float) $data['longitude'], isset($data['accuracy']) ? (int) round((float) $data['accuracy']) : null);

        return response()->json($result);
    }

    public function destroy(Request $request): JsonResponse
    {
        return response()->json(['removed' => LocationCapture::forget($request)]);
    }
}
