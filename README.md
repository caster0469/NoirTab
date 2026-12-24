# NoirTab

## ビルド

```bash
pnpm install
pnpm build
```

ビルド成果物は `dist/` に出力されます。

## Chrome への読み込み

1. Chrome で `chrome://extensions` を開く
2. 右上の「デベロッパー モード」を有効にする
3. 「パッケージ化されていない拡張機能を読み込む」をクリックし、`dist/` フォルダを選択する
