import React, { useMemo, useState } from "react";
import Button from "../Button/Button";
import ControlIcon from "../../assets/icons/ControlIcon";
import "./EvolutionPanel.scss";

const PAGE_SIZE = 20;

const getPageNumbers = (currentPage, totalPages) => {
  if (totalPages <= 5) return Array.from({ length: totalPages }, (_, index) => index);
  if (currentPage <= 1) return [0, 1, 2, "ellipsis", totalPages - 1];
  if (currentPage >= totalPages - 2) return [0, "ellipsis", totalPages - 3, totalPages - 2, totalPages - 1];
  return [0, "ellipsis", currentPage - 1, currentPage, currentPage + 1, "ellipsis", totalPages - 1];
};

const Chromosome = ({ label, route, className = "", marked = [], origins = [] }) => (
  <div className="chromosome-row">
    <span className="chromosome-label">{label}</span>
    <div className="chromosome-cells">
      {(route || []).map((city, index) => (
        <span className={`chromosome-cell ${className} ${origins[index] || ""} ${marked.includes(index) ? "is-marked" : ""}`} key={`${index}-${city}`}>
          {city + 1}
        </span>
      ))}
    </div>
  </div>
);

const EvolutionPanel = ({ snapshot, latestGeneration, viewedGeneration, isFollowingLatest,
  onSelectGeneration, onSelectRoute, onCloseIndividual, selectedIndividual, onShowRoute, page, onPageChange }) => {
  const [tab, setTab] = useState("population");

  const populationSize = snapshot?.populationSize || 0;
  const pageCount = Math.max(1, Math.ceil(populationSize / PAGE_SIZE));
  const firstItem = page * PAGE_SIZE;
  const pageNumbers = getPageNumbers(page, pageCount);
  const rangeStart = populationSize ? firstItem + 1 : 0;
  const rangeEnd = Math.min(firstItem + PAGE_SIZE, populationSize);
  const pageItems = useMemo(() => Array.from(
    { length: Math.min(PAGE_SIZE, Math.max(0, populationSize - firstItem)) },
    (_, localIndex) => {
      const index = firstItem + localIndex;
      const start = index * (snapshot?.cityCount || 0);
      return {
        index,
        length: snapshot?.lengths[index],
        route: snapshot ? Array.from(snapshot.routes.subarray(start, start + snapshot.cityCount)) : [],
      };
    },
  ), [firstItem, populationSize, snapshot]);
  const packedOps = snapshot?.operators;
  const ops = useMemo(() => packedOps ? {
    parent1: Array.from(packedOps.parent1),
    parent2: Array.from(packedOps.parent2),
    cut: packedOps.cut,
    child_before_mutation: Array.from(packedOps.child_before_mutation),
    child_after_mutation: Array.from(packedOps.child_after_mutation),
    swaps: Array.from(packedOps.swaps).reduce((pairs, value, index, flat) => {
      if (index % 2 === 0) pairs.push([value, flat[index + 1]]);
      return pairs;
    }, []),
  } : null, [packedOps]);
  const parent1Origin = ops
    ? ops.child_before_mutation.map((_, index) => index >= ops.cut.left && index <= ops.cut.right ? "from-parent1" : "from-parent2")
    : [];
  const swaps = ops?.swaps || [];
  const mutatedPositions = [...new Set(swaps.flat())];

  return (
    <section className="evolution-panel">
      <nav className="evolution-tabs" aria-label="Данные поколения">
        <button className={tab === "population" ? "is-active" : ""} onClick={() => setTab("population")}>Популяция</button>
        <button className={tab === "operators" ? "is-active" : ""} onClick={() => setTab("operators")}>Операторы</button>
      </nav>

      {tab === "population" ? (
        <div className="population-view">
          <div className="population-generation">
            <div className="population-generation__heading">
              <h3>Популяция поколения</h3>
              <div className="population-generation__navigation">
                <Button text="" icon={<ControlIcon name="previous" />} className="generation-arrow"
                  ariaLabel="Предыдущее поколение" variant="btn-outline" disabled={viewedGeneration <= 0}
                  onClick={() => onSelectGeneration(viewedGeneration - 1)} />
                <span className="generation-counter">{viewedGeneration} / {latestGeneration}</span>
                <Button text="" icon={<ControlIcon name="next" />} className="generation-arrow"
                  ariaLabel="Следующее рассчитанное поколение" variant="btn-outline" disabled={viewedGeneration >= latestGeneration}
                  onClick={() => onSelectGeneration(viewedGeneration + 1)} />
                {!isFollowingLatest && <Button text="К последнему" className="generation-latest" variant="btn-outline"
                  onClick={() => onSelectGeneration(latestGeneration)} />}
              </div>
            </div>
            <div className="population-generation__metrics">
              <span>Лучшая длина <strong>{Number.isFinite(snapshot?.best_length) ? snapshot.best_length.toFixed(2) : "—"}</strong></span>
              <span>Средняя длина <strong>{Number.isFinite(snapshot?.mean_length) ? snapshot.mean_length.toFixed(2) : "—"}</strong></span>
            </div>
          </div>
          {selectedIndividual ? (
            <div className="individual-details">
              <div className="individual-details__heading">
                <h3>Особь №{selectedIndividual.number}<span> · поколение {selectedIndividual.generation}</span></h3>
                <button type="button" className="individual-details__close" aria-label="Закрыть подробности особи"
                  onClick={onCloseIndividual}>
                  <ControlIcon name="close" />
                </button>
              </div>
              <div className="individual-details__values">
                <span>Маршрут: <strong>{[...selectedIndividual.route, selectedIndividual.route[0]].map((city) => city + 1).join(" → ")}</strong></span>
                <span>Длина: <strong>{Number(selectedIndividual.length).toFixed(2)}</strong></span>
              </div>
              <button type="button" className="individual-details__show" onClick={onShowRoute}>Показать маршрут</button>
            </div>
          ) : populationSize ? (
            <>
              <div className="population-list">
                <div className="population-header" aria-hidden="true">
                  <span>№ особи</span><span>Маршрут</span><span>Длина</span>
                </div>
                {pageItems.map(({ index, length, route }) => {
                  return (
                    <button className="population-row" key={index} onClick={() => onSelectRoute({ route, length, number: index + 1, generation: snapshot.generation })} title="Открыть подробности маршрута">
                      <span>{index + 1}</span>
                      <span className="population-route">{route.map((city) => city + 1).join(" → ")}</span>
                      <strong>{length.toFixed(2)}</strong>
                    </button>
                  );
                })}
              </div>
              <div className="population-pagination">
                <div className="population-pagination__controls" aria-label="Страницы популяции">
                  <button type="button" className="population-pagination__button" aria-label="Предыдущая страница"
                    disabled={page === 0} onClick={() => onPageChange((value) => value - 1)}>
                    <ControlIcon name="previous" />
                  </button>
                  {pageNumbers.map((pageNumber, index) => pageNumber === "ellipsis" ? (
                    <span className="population-pagination__ellipsis" key={`ellipsis-${index}`} aria-hidden="true">…</span>
                  ) : (
                    <button type="button" key={pageNumber} className={`population-pagination__button ${pageNumber === page ? "is-current" : ""}`}
                      aria-label={`Страница ${pageNumber + 1}`} aria-current={pageNumber === page ? "page" : undefined}
                      onClick={() => onPageChange(pageNumber)}>
                      {pageNumber + 1}
                    </button>
                  ))}
                  <button type="button" className="population-pagination__button" aria-label="Следующая страница"
                    disabled={page + 1 >= pageCount} onClick={() => onPageChange((value) => value + 1)}>
                    <ControlIcon name="next" />
                  </button>
                </div>
                <span className="population-pagination__range">Особи {rangeStart}–{rangeEnd} из {populationSize}</span>
              </div>
            </>
          ) : <p className="evolution-empty">Популяция появится после запуска алгоритма.</p>}
        </div>
      ) : (
        <div className="operators-view">
          {!ops ? <p className="evolution-empty">{snapshot?.generation === 0 ? "Для начального поколения генетические операции отсутствуют." : "Данные скрещивания и мутации появятся после первого поколения."}</p> : (
            <>
              <h3>Упорядоченное скрещивание (OX)</h3>
              <p className="operator-caption">Гены потомка в участке {ops.cut.left + 1}–{ops.cut.right + 1} взяты от первого родителя; остальные — от второго.</p>
              <Chromosome label="Родитель 1" route={ops.parent1} />
              <Chromosome label="Родитель 2" route={ops.parent2} />
              <Chromosome label="Потомок до мутации" route={ops.child_before_mutation} origins={parent1Origin} />
              <div className="operator-legend"><span><i className="legend-parent1" /> участок от родителя 1</span><span><i className="legend-parent2" /> гены от родителя 2</span></div>
              <h3>Обменная мутация</h3>
              <Chromosome label="До мутации" route={ops.child_before_mutation} marked={mutatedPositions} />
              <Chromosome label="После мутации" route={ops.child_after_mutation} marked={mutatedPositions} />
              {swaps.length ? <p className="operator-caption">Выполнено обменов: {swaps.length}. Позиции: {swaps.map(([a, b]) => `${a + 1}↔${b + 1}`).join(", ")}.</p> : <p className="operator-caption">В этом примере мутация не произошла.</p>}
            </>
          )}
        </div>
      )}
    </section>
  );
};

export default EvolutionPanel;
