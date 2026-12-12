export function db(v: number) {
    return v >= 0.5
        ? 40 * v - 30
        : v >= 0.25
          ? 80 * v - 50
          : v >= 0.0625
            ? 160 * v - 70
            : 480 * v - 90;
}

export function fromDb(d: number) {
    return Math.max(
        0,
        Math.min(
            1,
            d >= -10
                ? (d + 30) / 40
                : d >= -30
                  ? (d + 50) / 80
                  : d >= -60
                    ? (d + 70) / 160
                    : (d + 90) / 480,
        ),
    );
}
