#!/usr/bin/env bash
set -e
APP_DIR=/opt/dpn-ecs
sudo useradd --system --home "$APP_DIR" --shell /usr/sbin/nologin dpnecs 2>/dev/null || true
sudo mkdir -p "$APP_DIR"
sudo cp -r ./* "$APP_DIR"/
sudo mkdir -p "$APP_DIR/data/backups"
sudo chown -R dpnecs:dpnecs "$APP_DIR"
sudo cp deploy/dpn-ecs.service /etc/systemd/system/dpn-ecs.service
sudo systemctl daemon-reload
sudo systemctl enable dpn-ecs
sudo systemctl restart dpn-ecs
sudo systemctl status dpn-ecs --no-pager
