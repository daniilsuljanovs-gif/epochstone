<?php

namespace App\Http\Controllers\Game;

use App\Http\Controllers\Controller;
use App\Services\Game\EpochService;
use App\Services\Game\GameService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * The /play page and the JSON API of the game (session auth, CSRF). BRIEF 7.
 */
class GameController extends Controller
{
    public function __construct(private readonly EpochService $epoch, private readonly GameService $game) {}

    public function play(Request $request): Response
    {
        $user = $request->user();

        return Inertia::render('play', [
            // null only for guests while game.guest_demo is on (Epochstone has no guest demo)
            'state' => $user ? $this->epoch->state($user, $request->query('timescale', 1)) : null,
            'leaderboard' => $this->epoch->leaderboard($user, 'week', 10),
        ]);
    }

    public function state(Request $request): JsonResponse
    {
        return response()->json($this->epoch->state($request->user(), $request->query('timescale', 1)));
    }

    public function sync(Request $request): JsonResponse
    {
        $data = $request->validate([
            'elapsed' => ['required', 'numeric', 'min:0', 'max:1000000'],
            'clicks' => ['required', 'integer', 'min:0', 'max:100000000'],
            'auto_hits' => ['sometimes', 'integer', 'min:0', 'max:100000000'],
            'damage' => ['required', 'numeric', 'min:0'],
            'crust_damage' => ['required', 'numeric', 'min:0'],
            'workers' => ['required', 'array', 'size:5'],
            'workers.*' => ['integer', 'min:0', 'max:100000'],
            'tool' => ['required', 'integer', 'min:0', 'max:100000'],
            'fault_lines' => ['sometimes', 'integer', 'min:0', 'max:100000'],
            'geodes' => ['sometimes', 'integer', 'min:0', 'max:100000'],
            'heart_nodes' => ['sometimes', 'integer', 'min:0', 'max:5'],
            'echo_sparks' => ['sometimes', 'integer', 'min:0', 'max:100'],
            'abilities' => ['sometimes', 'array', 'max:50'],
            'abilities.*' => ['string', 'in:fire_rush,work_song,rockfall,tireless_hands'],
            'flasks' => ['sometimes', 'integer', 'min:0', 'max:9'],
            'milestones' => ['sometimes', 'integer', 'min:0'],
            'node_hits' => ['sometimes', 'integer', 'min:0', 'max:100'],
            'era_break' => ['sometimes', 'boolean'],
            'timescale' => ['sometimes', 'numeric', 'min:1'],
        ]);
        $data += ['auto_hits' => 0, 'fault_lines' => 0, 'geodes' => 0, 'heart_nodes' => 0, 'echo_sparks' => 0, 'abilities' => [], 'flasks' => 0];

        return response()->json($this->epoch->sync($request->user(), $data));
    }

    public function purchase(Request $request): JsonResponse
    {
        $data = $request->validate(['item' => ['required', 'string', 'max:40']]);
        $this->game->purchase($request->user(), $data['item']);

        return response()->json($this->epoch->state($request->user(), $request->query('timescale', 1), false));
    }

    public function equip(Request $request): JsonResponse
    {
        $data = $request->validate([
            'slot' => ['required', 'in:skin,perk,title'],
            'item' => ['required', 'string', 'max:60'],
        ]);
        $this->game->equip($request->user(), $data['slot'], $data['item']);

        return response()->json($this->epoch->state($request->user(), $request->query('timescale', 1), false));
    }

    public function leaderboard(Request $request): JsonResponse
    {
        $period = $request->query('period') === 'all' ? 'all' : 'week';
        $user = $request->user();

        return response()->json([
            'rows' => $this->epoch->leaderboard($user, $period, 20),
            'fastest_age10' => $user ? $this->epoch->stateRow($user)->fastest_age10 : null,
        ]);
    }
}
