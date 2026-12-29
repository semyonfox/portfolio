import { useState } from 'preact/hooks';

const finish = 6000;
const halfwayA = 2900;
const seconds = (hundredths: number) => (hundredths / 100).toFixed(2);

export default function SplitComparison() {
  const [halfwayB, setHalfwayB] = useState(3000);
  const gap = halfwayB - halfwayA;

  return (
    <div class="splits">
      <table>
        <caption class="sr-only">Two example 100 m swims, in seconds</caption>
        <thead>
          <tr>
            <th scope="col">Swim</th>
            <th scope="col">First 50 m</th>
            <th scope="col">Last 50 m</th>
            <th scope="col">Finish</th>
          </tr>
        </thead>
        <tbody>
          {[halfwayA, halfwayB].map((time, index) => (
            <tr key={index}>
              <th scope="row">{index === 0 ? 'A' : 'B'}</th>
              <td>{seconds(time)}</td>
              <td>{seconds(finish - time)}</td>
              <td>{seconds(finish)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <label class="split-control">
        <span>Swim B at 50 m</span>
        <strong>{seconds(halfwayB)} s</strong>
        <input
          type="range"
          min="27"
          max="33"
          step="0.1"
          value={halfwayB / 100}
          aria-label="Swim B at 50 m"
          aria-valuetext={`${seconds(halfwayB)} seconds`}
          onInput={(event) =>
            setHalfwayB(Math.round(event.currentTarget.valueAsNumber * 100))
          }
        />
      </label>
      <output>
        {gap === 0
          ? 'Both swims have identical splits.'
          : `B swam the last 50 m ${seconds(Math.abs(gap))} s ${gap > 0 ? 'faster' : 'slower'} than A.`}
      </output>
    </div>
  );
}
