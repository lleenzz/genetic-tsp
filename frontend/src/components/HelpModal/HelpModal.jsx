import React, { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import ControlIcon from "../../assets/icons/ControlIcon";
import "./HelpModal.scss";

const HelpModal = ({ isOpen, onClose, returnFocusRef }) => {
  const closeButtonRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return undefined;

    closeButtonRef.current?.focus();
    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      } else if (event.key === "Tab") {
        event.preventDefault();
        closeButtonRef.current?.focus();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      returnFocusRef.current?.focus();
    };
  }, [isOpen, onClose, returnFocusRef]);

  if (!isOpen) return null;

  return createPortal(
    <div
      className="help-modal-overlay"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        className="help-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="genetic-algorithm-help-title"
      >
        <button
          ref={closeButtonRef}
          type="button"
          className="help-modal__close"
          onClick={onClose}
          aria-label="Закрыть справку"
          title="Закрыть"
        >
          <ControlIcon name="close" />
        </button>
        <div className="help-modal__content">
          <h3 id="genetic-algorithm-help-title">О генетическом алгоритме</h3>
          <p>
            Генетический алгоритм – это метод оптимизации, основанный на
            принципах естественного отбора. Он постепенно улучшает набор
            возможных решений, чтобы найти наиболее подходящий результат.
          </p>
          <h4>Основные параметры</h4>
          <ul>
            <li>
              <strong>Количество городов</strong> – число точек, которые
              необходимо посетить.
            </li>
            <li>
              <strong>Размер популяции</strong> – количество вариантов маршрута
              в каждом поколении.
            </li>
            <li>
              <strong>Количество поколений</strong> – число этапов
              последовательного улучшения решений.
            </li>
            <li>
              <strong>Шанс мутации</strong> – вероятность случайного изменения
              маршрута для сохранения разнообразия решений.
            </li>
          </ul>
          <h4>Зачем это нужно?</h4>
          <p>
            Генетический алгоритм помогает находить короткие маршруты для задачи
            коммивояжёра. Визуализация показывает, как меняется найденное
            решение, а график позволяет наблюдать за сходимостью алгоритма.
          </p>
        </div>
      </section>
    </div>,
    document.body
  );
};

export default HelpModal;
