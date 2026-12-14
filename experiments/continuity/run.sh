#!/bin/sh
set -eu
cd "$(dirname "$0")"
export OPENBLAS_NUM_THREADS=1 MKL_NUM_THREADS=1 VECLIB_MAXIMUM_THREADS=1
export PYTHONDONTWRITEBYTECODE=1
py=${PYTHON:-python3}
mkdir -p build review
"${CXX:-c++}" -std=c++17 -O3 -Wall -Wextra -fPIC -shared silk.cpp -o build/silk.so
case ${1:-all} in
  probe)
    node control.mjs
    "$py" editions.py proof
    ;;
  all)
    node control.mjs
    "$py" compare.py
    "$py" trials.py
    "$py" editions.py proof
    "$py" editions.py print
    "$py" editions.py loop
    "$py" editions.py bench
    "$py" motion.py
    node boards.mjs
    "$py" verify.py
    ;;
  test) "$py" verify.py ;;
  *) echo "usage: sh run.sh [probe|all|test]" >&2; exit 2 ;;
esac
