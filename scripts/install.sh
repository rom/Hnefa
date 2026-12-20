#!/usr/bin/env bash
# Installs Hnefa! as a hardened systemd service.
#
# Usage: sudo scripts/install.sh [-b BINARY] [-p PORT]
#        sudo scripts/install.sh --uninstall
#   -b BINARY  server binary          (default: ./bin/hnefa, see 'make build')
#   -p PORT    port for a new config  (default: 8080)
#
# What it does:
#   * creates the system user "hnefa"
#   * installs the binary to /usr/local/bin/hnefa (root owned)
#   * creates /etc/hnefa/config.json (if absent) with
#     dataDir=/var/lib/hnefa
#   * installs deploy/systemd/* (service + certificate reload path unit)
#   * loads the SELinux module (SELinux enabled and devel files present) or
#     the AppArmor profile (AppArmor enabled)
#   * enables and starts hnefa.service
set -euo pipefail
root=$(cd "$(dirname "$0")/.." && pwd)
[ "$(id -u)" -eq 0 ] || { echo "run as root (sudo)" >&2; exit 1; }
units=(hnefa.service hnefa-certs-reload.path hnefa-certs-reload.service)

if [ "${1:-}" = "--uninstall" ]; then
  systemctl disable --now hnefa.service hnefa-certs-reload.path 2>/dev/null || true
  for u in "${units[@]}"; do rm -f "/etc/systemd/system/$u"; done
  systemctl daemon-reload
  rm -f /usr/local/bin/hnefa
  if [ -d /usr/local/share/doc/hnefa ]; then rm -r /usr/local/share/doc/hnefa; fi
  command -v semodule >/dev/null && semodule -r hnefa 2>/dev/null || true
  if [ -f /etc/apparmor.d/usr.local.bin.hnefa ]; then
    apparmor_parser -R /etc/apparmor.d/usr.local.bin.hnefa 2>/dev/null || true
    rm -f /etc/apparmor.d/usr.local.bin.hnefa
  fi
  echo "Uninstalled. Configuration (/etc/hnefa) and scores (/var/lib/hnefa) were kept."
  exit 0
fi

bin=$root/bin/hnefa port=8080
while getopts "b:p:h" o; do
  case "$o" in
    b) bin=$OPTARG ;;
    p) port=$OPTARG ;;
    *) sed -n '2,17p' "$0"; exit 1 ;;
  esac
done
[ -x "$bin" ] || { echo "binary $bin not found; run 'make build' first" >&2; exit 1; }
[[ "$port" =~ ^[0-9]+$ ]] && [ "$port" -ge 1 ] && [ "$port" -le 65535 ] || { echo "invalid port" >&2; exit 1; }

if ! id hnefa >/dev/null 2>&1; then
  useradd --system --user-group --no-create-home --home-dir /var/lib/hnefa \
    --shell "$(command -v nologin || echo /bin/false)" --comment "Hnefa! server" hnefa
  echo "created system user hnefa"
fi

install -o root -g root -m 0755 "$bin" /usr/local/bin/hnefa.new
mv -f /usr/local/bin/hnefa.new /usr/local/bin/hnefa

install -d -o root -g root -m 0755 /usr/local/share/doc/hnefa
install -m 0644 "$root"/docs/*.md /usr/local/share/doc/hnefa/

install -d -o root -g hnefa -m 0750 /etc/hnefa
install -d -o root -g hnefa -m 0750 /etc/hnefa/tls
install -d -o hnefa -g hnefa -m 0700 /var/lib/hnefa
for f in /etc/hnefa/tls/*.pem; do [ -e "$f" ] && chown root:hnefa "$f" && chmod 0640 "$f"; done
if [ ! -f /etc/hnefa/config.json ]; then
  sed -e 's#"dataDir": "data",#"dataDir": "/var/lib/hnefa",#' \
      -e "s#\"port\": 8080,#\"port\": $port,#" \
      "$root/configs/hnefa.json" > /etc/hnefa/config.json
  chown root:hnefa /etc/hnefa/config.json
  chmod 0640 /etc/hnefa/config.json
  echo "created /etc/hnefa/config.json"
fi
setpriv=()
command -v setpriv >/dev/null && setpriv=(setpriv --reuid=hnefa --regid=hnefa --init-groups --)
"${setpriv[@]}" /usr/local/bin/hnefa -config /etc/hnefa/config.json -check-config

for u in "${units[@]}"; do install -m 0644 "$root/deploy/systemd/$u" "/etc/systemd/system/$u"; done
if [ "$port" != 8080 ]; then
  sed -i "s/^SocketBindAllow=tcp:8080$/SocketBindAllow=tcp:$port/" /etc/systemd/system/hnefa.service
fi

if command -v selinuxenabled >/dev/null && selinuxenabled; then
  if [ -f /usr/share/selinux/devel/Makefile ]; then
    "$root/deploy/selinux/build.sh" "$port"
  else
    echo "SELinux is enabled but selinux-policy-devel is missing; Hnefa! runs unconfined by SELinux." >&2
  fi
elif [ -d /sys/kernel/security/apparmor ] && command -v apparmor_parser >/dev/null; then
  install -m 0644 "$root/deploy/apparmor/usr.local.bin.hnefa" /etc/apparmor.d/usr.local.bin.hnefa
  apparmor_parser -r /etc/apparmor.d/usr.local.bin.hnefa
  echo "AppArmor profile loaded (hnefa)"
fi

systemctl daemon-reload
systemctl enable hnefa.service
systemctl restart hnefa.service
[ -f /etc/hnefa/tls/fullchain.pem ] && systemctl enable --now hnefa-certs-reload.path || true
systemctl --no-pager status hnefa.service | head -5 || true
cat <<MSG

Installed. Next steps:
  * edit /etc/hnefa/config.json (port, TLS, defaults) and: systemctl restart hnefa
  * security exposure report: systemd-analyze security hnefa.service
  * logs: journalctl -u hnefa -f
MSG
