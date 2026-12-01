#!/bin/sh
set -eu

cp /usr/local/bin/crontab.txt /etc/crontabs/root
chmod 600 /etc/crontabs/root

echo "backup scheduler started (daily at 03:15 container time)"
exec crond -f -l 2 -c /etc/crontabs
