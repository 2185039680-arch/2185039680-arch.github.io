#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""抓取 Steam 公开数据 → steam/data.json

不需要账号密码，只需要两样东西：
  1) Steam Web API Key：https://steamcommunity.com/dev/apikey（免费）
  2) 你的 SteamID64（个人主页地址里那串 7656119... 的数字）

用法：
  python tools/steam_sync.py --api-key KEY --steamid 76561198xxxxxxxxx
  # 或者用环境变量（GitHub Actions 里就是这样注入的）
  STEAM_API_KEY=xxx STEAM_ID=7656... python tools/steam_sync.py

脚本只读公开数据，只写本地这一个 JSON 文件，不碰别的东西。
"""

import argparse
import json
import os
import sys
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timezone

API = "https://api.steampowered.com"
ICON = "https://media.steampowered.com/steamcommunity/public/images/apps/{appid}/{img}.jpg"


def api_get(path, params):
    url = API + path + "?" + urllib.parse.urlencode(params)
    req = urllib.request.Request(url, headers={"User-Agent": "cbd-site-steam-sync/1.0"})
    with urllib.request.urlopen(req, timeout=30) as resp:
        return json.loads(resp.read().decode("utf-8"))


def game_icon(appid, img):
    if not appid or not img:
        return ""
    return ICON.format(appid=appid, img=img)


def fetch_summary(key, steamid):
    data = api_get(
        "/ISteamUser/GetPlayerSummaries/v2/",
        {"key": key, "steamids": steamid},
    )
    players = (data.get("response") or {}).get("players") or []
    if not players:
        raise SystemExit("没拿到玩家资料：SteamID 是否正确、资料是否公开？")
    return players[0]


def fetch_owned(key, steamid):
    data = api_get(
        "/IPlayerService/GetOwnedGames/v1/",
        {
            "key": key,
            "steamid": steamid,
            "include_appinfo": 1,
            "include_played_free_games": 1,
        },
    )
    return (data.get("response") or {}).get("games") or []


def fetch_recent(key, steamid, count=8):
    data = api_get(
        "/IPlayerService/GetRecentlyPlayedGames/v1/",
        {"key": key, "steamid": steamid, "count": count},
    )
    return (data.get("response") or {}).get("games") or []


def build(key, steamid, top_n=6, recent_n=6):
    player = fetch_summary(key, steamid)
    owned = fetch_owned(key, steamid)
    recent = fetch_recent(key, steamid, count=recent_n)

    total_minutes = sum(int(g.get("playtime_forever") or 0) for g in owned)
    two_week_minutes = sum(int(g.get("playtime_2weeks") or 0) for g in recent)

    played = [g for g in owned if int(g.get("playtime_forever") or 0) > 0]
    played.sort(key=lambda g: int(g.get("playtime_forever") or 0), reverse=True)

    top = [
        {
            "appid": g.get("appid"),
            "name": g.get("name") or "Unknown",
            "hours": round(int(g.get("playtime_forever") or 0) / 60, 1),
            "icon": game_icon(g.get("appid"), g.get("img_icon_url")),
        }
        for g in played[:top_n]
    ]

    recent_list = [
        {
            "appid": g.get("appid"),
            "name": g.get("name") or "Unknown",
            "hours": round(int(g.get("playtime_2weeks") or 0) / 60, 1),
            "icon": game_icon(g.get("appid"), g.get("img_icon_url")),
        }
        for g in recent[:recent_n]
    ]

    return {
        "configured": True,
        "updated": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "player": {
            "steamid": player.get("steamid", steamid),
            "name": player.get("personaname") or "Steam",
            "avatar": player.get("avatarmedium") or player.get("avatarfull") or "",
            "state": int(player.get("personastate") or 0),
            "game": player.get("gameextrainfo") or "",
            "profileUrl": player.get("profileurl")
            or "https://steamcommunity.com/profiles/" + str(steamid),
        },
        "stats": {
            "games": len(owned),
            "totalHours": round(total_minutes / 60, 1),
            "twoWeekHours": round(two_week_minutes / 60, 1),
        },
        "recent": recent_list,
        "top": top,
    }


def main():
    parser = argparse.ArgumentParser(description="同步 Steam 公开数据到 steam/data.json")
    parser.add_argument("--api-key", default=os.environ.get("STEAM_API_KEY", ""))
    parser.add_argument("--steamid", default=os.environ.get("STEAM_ID", ""))
    parser.add_argument("--out", default="steam/data.json")
    parser.add_argument("--top", type=int, default=6)
    parser.add_argument("--recent", type=int, default=6)
    args = parser.parse_args()

    if not args.api_key:
        sys.exit("缺少 Steam Web API Key（--api-key 或环境变量 STEAM_API_KEY）")
    if not args.steamid:
        sys.exit("缺少 SteamID64（--steamid 或环境变量 STEAM_ID）")

    try:
        data = build(args.api_key, args.steamid, args.top, args.recent)
    except urllib.error.HTTPError as e:
        body = e.read().decode("utf-8", "ignore")[:200]
        sys.exit("Steam API 返回 %s：%s" % (e.code, body))
    except urllib.error.URLError as e:
        sys.exit("连不上 Steam API：%s" % e.reason)

    out_dir = os.path.dirname(os.path.abspath(args.out))
    os.makedirs(out_dir, exist_ok=True)
    with open(args.out, "w", encoding="utf-8", newline="\n") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
        f.write("\n")

    s = data["stats"]
    print("已写入 %s" % args.out)
    print(
        "  %s · %d 个游戏 · 总 %.1f 小时 · 近两周 %.1f 小时"
        % (data["player"]["name"], s["games"], s["totalHours"], s["twoWeekHours"])
    )


if __name__ == "__main__":
    main()
