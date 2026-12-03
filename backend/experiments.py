"""Серия воспроизводимых запусков GA с выгрузкой результатов в CSV."""

import argparse
import csv
import itertools
from pathlib import Path

from genetic_algorithm import GeneticAlgorithm, generate_cities


def parse_ints(value):
    return [int(item) for item in value.split(",") if item.strip()]


def parse_floats(value):
    return [float(item) for item in value.split(",") if item.strip()]


def run_experiments(args):
    output = Path(args.output)
    output.parent.mkdir(parents=True, exist_ok=True)
    columns = ["cities", "population", "mutation_rate", "generations", "repeat", "seed", "best_length", "compute_seconds"]
    with output.open("w", newline="", encoding="utf-8-sig") as file:
        writer = csv.DictWriter(file, fieldnames=columns)
        writer.writeheader()
        for n, population, mutation, generations in itertools.product(
            args.cities, args.populations, args.mutations, args.generations
        ):
            for repeat in range(args.repeats):
                seed = args.seed + repeat
                cities = generate_cities(n, seed)
                ga = GeneticAlgorithm(
                    cities, population, generations, mutation,
                    elite_size=min(10, population - 1),
                    tournament_k=min(5, population), seed=seed,
                )
                while ga.generation < generations:
                    ga.step()
                writer.writerow({
                    "cities": n, "population": population,
                    "mutation_rate": mutation, "generations": generations,
                    "repeat": repeat + 1, "seed": seed,
                    "best_length": f"{ga.best_length:.8f}",
                    "compute_seconds": f"{ga.compute_seconds:.8f}",
                })
                print(f"n={n}, P={population}, мутация={mutation}, G={generations}, "
                      f"запуск={repeat + 1}: длина={ga.best_length:.2f}, время={ga.compute_seconds:.3f} с")
    print(f"Результаты сохранены: {output.resolve()}")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cities", type=parse_ints, default=parse_ints("10,20,30,40,50"), help="Число городов, через запятую")
    parser.add_argument("--populations", type=parse_ints, default=parse_ints("50,100"), help="Размеры популяции, через запятую")
    parser.add_argument("--mutations", type=parse_floats, default=parse_floats("0.02,0.1"), help="Вероятности мутации, через запятую")
    parser.add_argument("--generations", type=parse_ints, default=parse_ints("100"), help="Число поколений, через запятую")
    parser.add_argument("--repeats", type=int, default=3, help="Число повторов с фиксированными последовательными seed")
    parser.add_argument("--seed", type=int, default=42, help="Первый seed серии")
    parser.add_argument("--output", default="experiments.csv", help="Путь к CSV")
    args = parser.parse_args()
    if args.repeats < 1:
        parser.error("--repeats должно быть не меньше 1")
    run_experiments(args)


if __name__ == "__main__":
    main()
