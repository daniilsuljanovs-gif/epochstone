import { it } from 'vitest';
import { GREEDY, simulateAges } from '../../resources/js/game/epochstone/sim';

// Prints the age table of the balance simulation: npx vp test tests/js/table.test.ts --silent=false
it('age table', () => {
    let total = 0;
    const lines = simulateAges(GREEDY, 25).map((x) => {
        total += x.seconds;

        return `age ${x.age}: ${(x.seconds / 60).toFixed(1)} min, total ${(total / 3600).toFixed(2)} h, echoes ${x.echoes}, workers ${x.workers.join('/')}, tool ${x.tool}`;
    });
    console.log(lines.join(String.fromCharCode(10)));
});
