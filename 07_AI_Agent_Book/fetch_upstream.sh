#!/usr/bin/env bash
# Tải có chọn lọc repo bojieli/ai-agent-book (khoảng 1,6 GB) — chỉ lấy bản tiếng Việt
# và các thí nghiệm dùng cho Học phần 11, tổng khoảng 15 MB.
#
#   ./fetch_upstream.sh            # lấy đúng commit đã ghim trong UPSTREAM.md
#   ./fetch_upstream.sh --latest   # lấy commit mới nhất trên main, in hash để cập nhật UPSTREAM.md
#
# Kết quả nằm ở _upstream/ (đã chặn trong .gitignore, không commit).
set -euo pipefail

REPO_URL="https://github.com/bojieli/ai-agent-book.git"
PINNED_COMMIT="b8cdc9c0470836bb1e78514baeb52d831597a6ef"

PATHS=(
  book-vi
  chapter1/web-search-agent
  chapter2/kv-cache
  chapter2/context-compression
  chapter3/sparse-embedding
  chapter3/dense-embedding
  chapter3/retrieval-pipeline
  chapter4/execution-tools
  chapter7/elo-leaderboard
  chapter8/premature-completion-dpo
  chapter9/trajectory-verifier
  chapter9/harness-safety-gate
)

HERE="$(cd "$(dirname "$0")" && pwd)"
DEST="$HERE/_upstream"

ref="$PINNED_COMMIT"
if [[ "${1:-}" == "--latest" ]]; then
  ref="main"
fi

if [[ ! -d "$DEST/.git" ]]; then
  git init -q "$DEST"
  git -C "$DEST" remote add origin "$REPO_URL"
fi

git -C "$DEST" sparse-checkout init --cone
git -C "$DEST" sparse-checkout set "${PATHS[@]}"
git -C "$DEST" fetch -q --depth 1 --filter=blob:none origin "$ref"
git -C "$DEST" checkout -q --detach FETCH_HEAD

commit="$(git -C "$DEST" rev-parse HEAD)"
date="$(git -C "$DEST" log -1 --format=%cI)"
size="$(du -sh "$DEST" | cut -f1)"
echo "Đã lấy ai-agent-book @ $commit ($date), dung lượng $size → $DEST"
if [[ "$commit" != "$PINNED_COMMIT" ]]; then
  echo "Commit khác bản ghim. Xem thay đổi của book-vi/ rồi cập nhật PINNED_COMMIT ở đây và trong UPSTREAM.md."
fi
