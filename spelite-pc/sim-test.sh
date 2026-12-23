#!/usr/bin/env bash
# Pārbūvē un palaiž visas fizikas pārbaudes vienlaikus: ./sim-test.sh ceļš/līdz/sim_test
T=$1; ninja -C "$(dirname "$T")" sim_test > /dev/null || { echo "sim_test nebūvējas"; exit 2; }; D=$(mktemp -d); for p in main r0 r1 r2 r3 j1 j2 j3 karjera policija boss drifts bojats; do ( "$T" $([ $p = main ] || echo $p) > "$D/$p" 2>&1; echo $? > "$D/$p.rc" ) & done; wait; f=0; for p in main r0 r1 r2 r3 j1 j2 j3 karjera policija boss drifts bojats; do cat "$D/$p"; [ "$(cat "$D/$p.rc")" = 0 ] || f=1; done; rm -r "$D"; exit $f
