#!/usr/bin/env bash
# 自動の検査の結果を GitHub の Issue 1件にまとめる(ワークフローから呼ぶ)。
#   notify_issue.sh <見出し> <ok|ng> <本文のファイル>
# ng = 同じ見出しの Issue が開いていればコメントを足し、無ければ開く。ok = 開いていれば閉じる。
# 直っている間は何も書かないので、通知が来るのは「壊れたとき」と「直ったとき」だけ。
set -euo pipefail
title="$1"; state="$2"; body="$3"
n=$(gh issue list --state open --search "in:title \"$title\"" --json number,title --jq "map(select(.title==\"$title\"))[0].number // empty")
run="$GITHUB_SERVER_URL/$GITHUB_REPOSITORY/actions/runs/$GITHUB_RUN_ID"
if [ "$state" = ng ]; then
  { grep -E '❌|✗|問題あり|^    ' "$body" | head -30 || tail -15 "$body"; echo; echo "$run"; } > /tmp/issue.md
  if [ -n "$n" ]; then
    # 同じ中身を毎日書き足さない
    last=$(gh issue view "$n" --json body,comments --jq '([.body]+[.comments[].body])[-1]' | grep -v actions/runs || true)
    [ "$last" = "$(grep -v actions/runs /tmp/issue.md)" ] || gh issue comment "$n" --body-file /tmp/issue.md
  else gh issue create --title "$title" --body-file /tmp/issue.md; fi
elif [ -n "$n" ]; then gh issue close "$n" --comment "直りました。 $run"; fi
