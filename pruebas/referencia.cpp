// Corre el C++ original con una semilla y escribe cada generación, para compararla con web/modelo.js.
// Uso: referencia <semilla> <jugadores> <estados> <rondas> <generaciones> <acumular 0|1>
#include <QVector>
#include <cstdlib>
#include <iostream>
#define class struct // abre los miembros privados sin tocar el original
#include "Prisionero.h"
#undef class

static void escribir(Prisionero &p) {
    for (int i = 0; i < p.jugadores.size(); i++) {
        Jugador *j = p.jugadores.at(i);
        cout << j->obtenerGanancia() << ":";
        for (int e = 1; e <= j->obtenerNumeroEstados(); e++) {
            QVector<int> s = j->obtenerMaquinaEstados()->obtenerEstado(e);
            cout << s.at(1) << "," << s.at(2) - 1 << "," << s.at(3) - 1 << ";";
        }
        cout << " ";
    }
    cout << "\n";
}

int main(int, char **v) {
    srand(atoi(v[1]));
    int jugadores = atoi(v[2]), rondas = atoi(v[4]);
    Prisionero p(jugadores, atoi(v[3]));
    p.inicializarPrisionero(5, 3, 1, 0, rondas);
    escribir(p);
    for (int g = 0; g < atoi(v[5]); g++) {
        if (atoi(v[6])) {
            p.evolucionar(1, jugadores, rondas, 0.6, 0.1);
        } else {
            p.reducirPoblacion((int)(0.6 * jugadores));
            p.aumentarPoblacionSinCruce(jugadores);
            for (int i = 0; i < p.jugadores.size(); i++) p.jugadores.at(i)->resetearGanancia();
            p.mutarJugadores(0.1);
            p.jugar(rondas);
        }
        escribir(p);
    }
}
