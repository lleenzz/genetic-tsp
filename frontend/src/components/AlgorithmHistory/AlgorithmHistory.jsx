import React, { useEffect, useMemo, useRef, useState } from "react";
import "./AlgorithmHistory.scss";

const AlgorithmHistory = ({ history = [] }) => {
  const tableRef = useRef(null);
  const chartRef = useRef(null);

  const [chartSize, setChartSize] = useState({
    width: 380,
    height: 190,
  });

  useEffect(() => {
    if (tableRef.current) {
      tableRef.current.scrollTop = tableRef.current.scrollHeight;
    }
  }, [history.length]);

  // Автоматически определяем доступный размер области графика.
  useEffect(() => {
    const element = chartRef.current;

    if (!element || typeof ResizeObserver === "undefined") return;

    const observer = new ResizeObserver((entries) => {
      const { width, height } = entries[0].contentRect;

      const nextSize = {
        width: Math.round(width),
        height: Math.round(height),
      };

      if (nextSize.width <= 0 || nextSize.height <= 0) return;

      setChartSize((previous) => {
        if (
          previous.width === nextSize.width &&
          previous.height === nextSize.height
        ) {
          return previous;
        }

        return nextSize;
      });
    });

    observer.observe(element);

    return () => observer.disconnect();
  }, []);

  const bestValues = useMemo(() => history.map((item) => Number(typeof item === "object" ? item.best : item)).filter(Number.isFinite), [history]);
  const meanValues = useMemo(() => history.map((item) => Number(typeof item === "object" ? item.mean : item)).filter(Number.isFinite), [history]);
  const values = [...bestValues, ...meanValues];
  const bestValue = bestValues.length ? Math.min(...bestValues).toFixed(2) : "—";

  const chart = useMemo(() => {
    if (!bestValues.length) return null;

    const { width, height } = chartSize;

    // Поля графика подстраиваются под его реальные размеры.
    const left = Math.min(86, Math.max(72, width * 0.23));
    const rightMargin = Math.min(32, Math.max(24, width * 0.07));
    const right = width - rightMargin;

    const top = Math.min(20, Math.max(15, height * 0.08));
    const bottomMargin = Math.min(56, Math.max(48, height * 0.28));
    const bottom = height - bottomMargin;
    const axisLabelX = 20;
    const axisLabelCenterY = (top + bottom) / 2;

    const minValue = Math.min(...values);
    const maxValue = Math.max(...values);

    let dataMin = minValue;
    let dataMax = maxValue;

    if (dataMin === dataMax) {
      const padding = Math.abs(dataMin) * 0.05 || 1;
      dataMin -= padding;
      dataMax += padding;
    }

    // Подбираем удобный шаг шкалы на основе полученных данных.
    const range = dataMax - dataMin;
    const rawStep = range / 4;
    const magnitude = Math.pow(10, Math.floor(Math.log10(rawStep)));
    const normalizedStep = rawStep / magnitude;

    let niceStep;

    if (normalizedStep <= 1) {
      niceStep = magnitude;
    } else if (normalizedStep <= 2) {
      niceStep = 2 * magnitude;
    } else if (normalizedStep <= 5) {
      niceStep = 5 * magnitude;
    } else {
      niceStep = 10 * magnitude;
    }

    const axisMin = Math.floor(dataMin / niceStep) * niceStep;
    const axisMax = Math.ceil(dataMax / niceStep) * niceStep;

    const plotWidth = right - left;
    const plotHeight = bottom - top;

    const makePoints = (series) => series.map((value, index) => {
      const x =
        series.length === 1
          ? left + plotWidth / 2
          : left + (index / (series.length - 1)) * plotWidth;

      const y = top + ((axisMax - value) / (axisMax - axisMin)) * plotHeight;

      return `${x},${y}`;
    }).join(" ");

    const yTicks = [];

    for (
      let value = axisMin;
      value <= axisMax + niceStep * 0.001;
      value += niceStep
    ) {
      yTicks.push({
        value: Number(value.toPrecision(6)).toString(),
        y: top + ((axisMax - value) / (axisMax - axisMin)) * plotHeight,
      });
    }

    const xLabels = [
      ...new Set([1, Math.ceil(bestValues.length / 2), bestValues.length]),
    ];

    const xTicks = xLabels.map((generation) => ({
      label: String(generation),
      x:
      bestValues.length === 1
          ? left + plotWidth / 2
          : left + ((generation - 1) / (bestValues.length - 1)) * plotWidth,
    }));

    return {
      bestPoints: makePoints(bestValues),
      meanPoints: makePoints(meanValues),
      yTicks,
      xTicks,
      left,
      right,
      top,
      bottom,
      axisLabelX,
      axisLabelCenterY,
      width,
      height,
    };
  }, [bestValues, meanValues, chartSize]);

  return (
    <aside className="algorithm-history">
      <div className="algorithm-history__header">
        <h2>Анализ алгоритма</h2>
      </div>

      <section className="algorithm-history__table-section">
        <h4 className="algorithm-history__section-title">История поколений</h4>

        <div className="algorithm-history__table">
          <div className="algorithm-history__table-head">
            <span>Поколение</span>
            <span>Лучшая длина</span>
          </div>

          <div className="algorithm-history__table-body" ref={tableRef}>
            {bestValues.length === 0 ? (
              <div className="algorithm-history__empty">
                История появится после запуска алгоритма
              </div>
            ) : (
              bestValues.map((length, index) => (
                <div className="algorithm-history__table-row" key={index}>
                  <span>{index + 1}</span>
                  <span>{length.toFixed(2)}</span>
                </div>
              ))
            )}
          </div>
        </div>
      </section>

      <section className="algorithm-history__chart-section">
        <div className="algorithm-history__best">
          <span>Лучшее значение</span>
          <strong>{bestValue}</strong>
        </div>

        <h4 className="algorithm-history__section-title">График сходимости</h4>
        <div className="algorithm-history__legend"><span><i className="is-best" /> Лучшее в поколении</span><span><i className="is-mean" /> Среднее</span></div>

        <div className="algorithm-history__chart" ref={chartRef}>
          {!chart ? (
            <div className="algorithm-history__chart-empty">
              График появится после запуска алгоритма
            </div>
          ) : (
            <svg
              viewBox={`0 0 ${chart.width} ${chart.height}`}
              className="algorithm-history__chart-svg"
              role="img"
              aria-label="График изменения лучшей длины маршрута по поколениям"
              preserveAspectRatio="xMidYMid meet"
            >
              <defs>
                <marker
                  id="chart-arrow"
                  markerWidth="10"
                  markerHeight="10"
                  refX="7"
                  refY="5"
                  orient="auto"
                  markerUnits="userSpaceOnUse"
                >
                  <path d="M0,0 L10,5 L0,10" fill="var(--TWhite)" />
                </marker>
              </defs>

              {chart.yTicks.map((tick, index) => (
                <g key={index}>
                  <line
                    x1={chart.left}
                    y1={tick.y}
                    x2={chart.right}
                    y2={tick.y}
                    className="algorithm-history__chart-grid"
                  />

                  <text
                    x={chart.left - 8}
                    y={tick.y + 4}
                    textAnchor="end"
                    className="algorithm-history__chart-tick"
                  >
                    {tick.value}
                  </text>
                </g>
              ))}

              {/* Вертикальная ось со стрелкой */}
              <line
                x1={chart.left}
                y1={chart.bottom}
                x2={chart.left}
                y2={chart.top - 8}
                className="algorithm-history__chart-axis"
                markerEnd="url(#chart-arrow)"
              />

              {/* Горизонтальная ось со стрелкой */}
              <line
                x1={chart.left}
                y1={chart.bottom}
                x2={chart.right + 12}
                y2={chart.bottom}
                className="algorithm-history__chart-axis"
                markerEnd="url(#chart-arrow)"
              />

              {/* Подпись вертикальной оси */}
              <text
                x={chart.axisLabelX}
                y={chart.axisLabelCenterY}
                textAnchor="middle"
                transform={`rotate(-90 ${chart.axisLabelX} ${chart.axisLabelCenterY})`}
                className="algorithm-history__chart-axis-label"
              >
                Длина маршрута
              </text>

              {bestValues.length > 1 && (
                <polyline
                  points={chart.bestPoints}
                  className="algorithm-history__chart-line is-best"
                />
              )}

              {meanValues.length > 1 && <polyline points={chart.meanPoints} className="algorithm-history__chart-line is-mean" />}

              {bestValues.length === 1 && (
                <circle
                  cx={Number(chart.bestPoints.split(" ")[0].split(",")[0])}
                  cy={Number(chart.bestPoints.split(" ")[0].split(",")[1])}
                  r="4"
                  className="algorithm-history__chart-point is-best"
                />
              )}

              {meanValues.length === 1 && <circle cx={Number(chart.meanPoints.split(" ")[0].split(",")[0])} cy={Number(chart.meanPoints.split(" ")[0].split(",")[1])} r="4" className="algorithm-history__chart-point is-mean" />}

              {chart.xTicks.map((tick, index) => (
                <text
                  key={index}
                  x={tick.x}
                  y={chart.bottom + 18}
                  textAnchor="middle"
                  className="algorithm-history__chart-tick"
                >
                  {tick.label}
                </text>
              ))}

              {/* Подпись горизонтальной оси */}
              <text
                x={(chart.left + chart.right) / 2}
                y={chart.height - 6}
                textAnchor="middle"
                className="algorithm-history__chart-axis-label"
              >
                Поколение
              </text>
            </svg>
          )}
        </div>
      </section>
    </aside>
  );
};

export default AlgorithmHistory;
