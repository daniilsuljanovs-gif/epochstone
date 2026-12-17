<?php

namespace App\Services;

use Illuminate\Support\Facades\DB;

/**
 * Gap-free counters (invoice numbers). Must be called inside a transaction.
 */
class Sequence
{
    public static function next(string $name): int
    {
        return DB::transaction(function () use ($name) {
            $row = DB::table('sequences')->where('name', $name)->lockForUpdate()->first();

            if ($row === null) {
                DB::table('sequences')->insert(['name' => $name, 'value' => 1]);

                return 1;
            }

            $value = (int) $row->value + 1;
            DB::table('sequences')->where('name', $name)->update(['value' => $value]);

            return $value;
        });
    }
}
