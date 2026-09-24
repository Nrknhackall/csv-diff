# csv-diff

CSVを任意のキー列で比較し、追加・削除・変更された行のキーをJSONで返すCLIです。データ移行前の差分確認に使えるよう、行順ではなくキーで比較します。

```bash
node src/cli.mjs before.csv after.csv customer_id
pnpm test
```

入力CSVはシンプルなカンマ区切り形式を対象にします。引用符や改行を含む本格的なCSVは、専用パーサーを導入する拡張点として明記しています。
