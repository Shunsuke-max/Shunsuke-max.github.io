"""Rebuild the portfolio's precomputed runs. Start in the repository root:
python -m pip install numpy==2.3.5 scikit-learn==1.8.0
OPENBLAS_NUM_THREADS=1 python experiments/world/train.py
"""
import json
from pathlib import Path

import numpy as np
from sklearn.neural_network import MLPRegressor
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

HZ, CUT, END = 60, 18, 72
G, RADIUS = 9.81, 0.112
NORMAL, SOFT = 0.84, 0.46
TIMES = np.arange(END + 1) / HZ
OUTPUT = Path(__file__).resolve().parents[2] / 'assets/world/runs.json'


def launches(count, seed):
    # x, horizontal velocity, height of the bottom of the ball, vertical velocity (SI)
    return np.random.default_rng(seed).uniform(
        [-1.32, 1.86, .43, 1.2], [-1.16, 2.18, .78, 2.28], size=(count, 4)
    )


def simulate(initial, restitution):
    """Ballistic flight with exact impact times and frictionless rebounds."""
    x, vx, height, vz = initial.T[:, :, None]
    remaining = np.broadcast_to(TIMES, (len(initial), len(TIMES)))
    # The first contact follows the same free flight for either floor.
    speed = np.sqrt(vz**2 + 2 * G * height)
    impact = (vz + speed) / G
    z = height + vz * remaining - .5 * G * remaining**2
    remaining = remaining - impact
    bounce = speed * restitution
    while np.any(remaining >= 0):
        z = np.where(remaining >= 0, bounce * remaining - .5 * G * remaining**2, z)
        remaining = remaining - 2 * bounce / G
        bounce = bounce * restitution
        if bounce.max() < .001:
            z = np.where(remaining >= 0, 0, z)
            break
    return np.stack([x + vx * TIMES, np.maximum(0, z) + RADIUS], axis=2)


def flatten(points):
    return points.reshape(len(points), -1)


def forecast(model, observed):
    # Only the 19 observed (x, z) pairs are inputs. Neither the floor nor
    # the simulator state after the cutoff is available to the network.
    assert observed.shape[1:] == (CUT + 1, 2)
    return model.predict(flatten(observed)).reshape(len(observed), END - CUT, 2)


def distances(prediction, truth):
    return np.linalg.norm(prediction - truth[:, CUT + 1:], axis=2)


def main():
    train = simulate(launches(4096, 37), NORMAL)
    net = make_pipeline(StandardScaler(), MLPRegressor(
        hidden_layer_sizes=(64, 64), random_state=7, max_iter=600,
        batch_size=128, tol=1e-6, n_iter_no_change=20,
    ))
    net.fit(flatten(train[:, :CUT + 1]), flatten(train[:, CUT + 1:]))
    # Same held-out launches in both regimes. Do not fit to the softer floor.
    test = launches(512, 101)
    test_normal = simulate(test, NORMAL)
    test_soft = simulate(test, SOFT)
    observed = test_normal[:, :CUT + 1]
    assert np.array_equal(observed, test_soft[:, :CUT + 1])
    pred = forecast(net, observed)
    print('Mean Euclidean error across 512 launches x 54 future samples (m)')
    for label, actual in [('normal', test_normal), ('soft', test_soft)]:
        print(label, distances(pred, actual).mean())

    # A separate illustrative launch, not part of fitting or evaluation.
    launch = np.array([[-1.24, 2.48 / 1.2, .60, 1.90]])
    normal, soft = [simulate(launch, e) for e in (NORMAL, SOFT)]
    assert np.array_equal(normal[:, :CUT + 1], soft[:, :CUT + 1])
    predicted = forecast(net, normal[:, :CUT + 1])
    data = dict(hz=HZ, cutoff=CUT, radius=RADIUS,
                observed=normal[0, :CUT + 1].round(6).tolist(),
                forecast=predicted[0].round(6).tolist(),
                normal=normal[0, CUT + 1:].round(6).tolist(),
                soft=soft[0, CUT + 1:].round(6).tolist())
    OUTPUT.write_text(json.dumps(data, separators=(',', ':')) + '\n', encoding='utf8')
    for label, actual in [('normal', normal), ('soft', soft)]:
        print('Demo', label, 'errors at 0.9 s, 1.2 s (m)', distances(predicted, actual)[0, [35, 53]])


if __name__ == '__main__':
    main()
