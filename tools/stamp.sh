#!/bin/sh
# Zet in sw.js bij elk app-bestand zijn controlegetal. Draaien na elke wijziging, vóór het vastleggen:
#   sh tools/stamp.sh
# Een test (test/index.html) bewaakt dat het klopt.
cd "$(dirname "$0")/.." || exit 1
grep -oE "^  '[^']+': '[0-9a-f]*'" sw.js | cut -d"'" -f2 | while read -r f; do
  file=$f; [ "$f" = './' ] && file=index.html
  sum=$(sha256sum "$file" | cut -c1-12)
  [ -n "$sum" ] || { echo "ontbreekt: $file"; exit 1; }
  sed -i "s#^  '$f': '[0-9a-f]*'#  '$f': '$sum'#" sw.js
done
echo "sw.js bijgewerkt"
