/**
 * 非機能要件シミュレーター 定義データ
 *
 * ■ section のプロパティ
 *   title       : セクション名
 *   defaultMode : 画面を開いたときの表示モード('basic' | 'detail')
 *   fields      : 項目の配列
 *
 * ■ field のプロパティ
 *   id        : 項目ID(一意)
 *   level     : 'basic' = 必須(基本モードでも表示) / 'detail' = 任意(詳細モードでのみ表示)
 *   label     : 表示名
 *   type      : 'number' | 'select' | 'multi-select'
 *   default   : 初期値。基本・詳細ともに null(ブランク)で始める。基本項目はレポート出力時に必須チェックする
 *   example   : (詳細項目のみ)入力の目安。数値のプレースホルダや選択肢の推奨値の表示に使う
 *   options   : select / multi-select の選択肢
 *   min/max/step : number の入力範囲
 *   showIf    : (任意) 表示条件。条件を満たさない場合は非表示にし、レポートでは「対象外」とする
 *               { id: '参照する項目ID', equals: '値' }      … 値と一致するとき表示
 *               { id: '参照する項目ID', not: '値' }         … 値と一致しないとき表示
 *               { id: '参照する項目ID', in: ['値1','値2'] }  … いずれかと一致するとき表示
 *               参照先が未入力のときは非表示になる
 *
 * ■ 入力状態の考え方
 *   ・基本項目は必須。初期値はブランク(null)で、基本モードのレポート出力時に必須チェックを行う。
 *   ・詳細項目は任意。未入力(null / 空文字 / 空配列)は「未検討」としてレポートに出す。
 *     検討した結果「不要」の場合は、「なし」「対応しない」などの実際の選択肢で表す。
 *   ・数値の 0 は入力済み。空欄(null / '')だけが未入力。
 *   ・画面では、選択式の先頭に「未検討」(値は null)を置き、選択を取り消せるようにする。
 *   ・詳細モードは全項目を表示する(基本項目 ⊂ 詳細モード)。モード切り替えはセクションごと。
 *   ・基本モードに戻しても、詳細項目に入力した値は保持する(レポートにも反映する)。
 *   ・未入力・非表示の項目を参照する整合性チェックは、その部分を「不明」として扱う(consistencyRules.js)。
 */
const demoData = {
    availability: {
        title: '可用性要件',
        defaultMode: 'basic',
        fields: [
            { id: 'service_hours', level: 'basic', label: 'サービス提供時間', type: 'select', options: ['平日日中(9:00〜18:00)', '平日拡張(8:00〜22:00)', '24時間365日'], default: null },
            { id: 'planned_downtime', level: 'detail', label: '計画停止(メンテナンス)', type: 'select', options: ['なし', '月1回(夜間)', '四半期1回', '年数回(連休中)'], default: null, example: '月1回(夜間)' },
            { id: 'uptime', level: 'basic', label: '目標稼働率 (%)', type: 'number', min: 99, max: 99.999, step: 0.001, default: null },
            { id: 'rto', level: 'basic', label: 'RTO (目標復旧時間)', type: 'select', options: ['15分以内', '1時間以内', '4時間以内', '8時間以内', '24時間以内', '翌営業日'], default: null },
            { id: 'rpo', level: 'basic', label: 'RPO (目標復旧時点)', type: 'select', options: ['0(直前まで)', '5分前', '1時間前', '24時間前(日次バックアップ時点)'], default: null },
            { id: 'redundancy', level: 'basic', label: '冗長構成', type: 'select', options: ['単一構成', 'マルチAZ', 'マルチリージョン'], default: null },
            { id: 'dr', level: 'basic', label: '災害対策 (DR) 構成', type: 'select', options: ['なし', 'バックアップのみ遠隔地保管', 'コールドスタンバイ', 'ウォームスタンバイ', 'ホットスタンバイ(Active-Active)'], default: null },
            { id: 'backup', level: 'basic', label: 'バックアップ頻度', type: 'select', options: ['取得しない', '日次', '日次差分+週次フル', '1時間ごと', '継続的(ログ連続退避)'], default: null },
            { id: 'backup_retention', level: 'detail', label: 'バックアップ保存期間', type: 'select', options: ['7日', '30日', '90日', '1年以上'], default: null, example: '30日' },
            { id: 'backup_location', level: 'detail', label: 'バックアップ保管場所', type: 'select', options: ['同一リージョン', '別リージョン(遠隔地)'], default: null, example: '同一リージョン' },
            { id: 'backup_immutable', level: 'detail', label: 'バックアップの不変化(改ざん・削除の防止)', type: 'select', options: ['なし', 'あり(WORM・オブジェクトロック等)'], default: null, example: 'あり(WORM・オブジェクトロック等)' },
            { id: 'sla_exclusion', level: 'detail', label: '外部サービス障害の免責範囲', type: 'multi-select', options: ['クラウド基盤', '決済代行', '外部API', '通信回線', '免責なし'], default: null }
        ]
    },
    performance: {
        title: '性能・拡張性要件',
        defaultMode: 'basic',
        fields: [
            { id: 'users_registered', level: 'basic', label: '登録ユーザー数 (名)', type: 'number', min: 0, step: 100, default: null },
            { id: 'dau', level: 'basic', label: 'DAU (1日あたり利用者数・名)', type: 'number', min: 0, step: 100, default: null },
            { id: 'growth', level: 'detail', label: '3年後の成長率', type: 'select', options: ['100%(増加なし)', '150%', '200%', '300%以上'], default: null, example: '150%' },
            { id: 'concurrent', level: 'basic', label: 'ピーク時同時接続数', type: 'number', default: null },
            { id: 'peak_timing', level: 'detail', label: 'ピーク発生タイミング', type: 'multi-select', options: ['常時', '始業・昼休み', '月末・締日', 'キャンペーン・セール時', '季節要因'], default: null, example: ['始業・昼休み'] },
            { id: 'response', level: 'basic', label: '目標応答速度 (ms)', type: 'number', default: null },
            { id: 'response_basis', level: 'detail', label: '応答速度の測定基準', type: 'select', options: ['平均', '95パーセンタイル', '99パーセンタイル'], default: null, example: '95パーセンタイル' },
            { id: 'report_response', level: 'detail', label: '帳票・集計の応答時間 (秒)', type: 'number', min: 1, default: null, example: 10 },
            { id: 'report_async', level: 'detail', label: '応答時間超過時の扱い', type: 'select', options: ['非同期バッチ化する', '同期処理のまま'], default: null, example: '非同期バッチ化する' },
            { id: 'batch', level: 'basic', label: '夜間バッチ', type: 'select', options: ['なし', '日次のみ', '日次+月次'], default: null },
            { id: 'batch_deadline', level: 'detail', label: 'バッチ完了期限', type: 'select', options: ['始業前(7:00)', '始業時(9:00)', '当日中'], default: null, example: '始業前(7:00)', showIf: { id: 'batch', not: 'なし' } },
            { id: 'data_growth', level: 'basic', label: 'データ増加量 (GB/年)', type: 'number', min: 0, default: null },
            { id: 'data_years', level: 'detail', label: 'データ保管想定年数 (年)', type: 'number', min: 1, default: null, example: 5 },
            { id: 'scaling', level: 'basic', label: '拡張戦略', type: 'select', options: ['固定構成', '手動スケール', '自動スケールアップ', '自動スケールアウト'], default: null },
            { id: 'scale_max', level: 'detail', label: '最大スケール台数 (台)', type: 'number', min: 1, default: null, example: 4, showIf: { id: 'scaling', in: ['自動スケールアップ', '自動スケールアウト'] } },
            { id: 'bulk_max_rows', level: 'detail', label: '大量処理の上限:1回あたり最大件数 (件)', type: 'number', min: 1, step: 1000, default: null, example: 10000 },
            { id: 'bulk_max_mb', level: 'detail', label: '大量処理の上限:最大ファイルサイズ (MB)', type: 'number', min: 1, default: null, example: 50 },
            { id: 'archive', level: 'detail', label: 'データアーカイブ', type: 'select', options: ['なし', '1年経過で退避', '3年経過で退避', '5年経過で退避'], default: null, example: 'なし' },
            { id: 'loadtest_env', level: 'detail', label: '負荷テスト環境', type: 'select', options: ['本番同等', '本番の1/2構成', '本番の1/4構成', '実施しない'], default: null, example: '本番の1/2構成' },
            { id: 'loadtest_data', level: 'detail', label: '負荷テストのデータ量 (万件)', type: 'number', min: 1, default: null, example: 10, showIf: { id: 'loadtest_env', not: '実施しない' } }
        ]
    },
    operation: {
        title: '運用・保守性要件',
        defaultMode: 'basic',
        fields: [
            { id: 'monitoring', level: 'basic', label: '監視項目', type: 'multi-select', options: ['死活監視', 'リソース監視', 'ログ監視', 'APM(性能監視)', '外形監視(URL)'], default: null },
            { id: 'monitor_interval', level: 'detail', label: '監視間隔', type: 'select', options: ['1分', '5分', '15分'], default: null, example: '5分' },
            { id: 'alert_channel', level: 'basic', label: 'アラート通知先', type: 'multi-select', options: ['メール', 'Slack・Teams', '電話・SMS'], default: null },
            { id: 'alert_latency', level: 'detail', label: '異常検知から通知までの時間', type: 'select', options: ['即時', '5分以内', '15分以内', '30分以内'], default: null, example: '5分以内' },
            { id: 'log_types', level: 'detail', label: '取得ログの種類', type: 'multi-select', options: ['アクセスログ', 'アプリエラーログ', '操作監査ログ', 'DBクエリログ'], default: null, example: ['アクセスログ', 'アプリエラーログ'] },
            { id: 'log_retention', level: 'basic', label: 'ログ保存期間', type: 'select', options: ['90日', '1年', '3年', '5年以上'], default: null },
            { id: 'support_hours', level: 'basic', label: '運用サポート時間', type: 'select', options: ['平日日中', '平日日中+緊急時24時間受付', '24時間365日'], default: null },
            { id: 'offhours_response', level: 'basic', label: '夜間・休日の障害対応', type: 'select', options: ['翌営業日対応', 'オンコール(通知のみ)', '常駐・即時対応'], default: null },
            { id: 'deliverables', level: 'detail', label: '引き渡し成果物', type: 'multi-select', options: ['運用手順書', '環境構築書', '構成図', 'ソースコード', '設計書', 'テスト結果'], default: null, example: ['運用手順書', '環境構築書', '構成図', 'ソースコード'] },
            { id: 'renewal', level: 'detail', label: 'SSL証明書・ドメイン・APIキー更新', type: 'select', options: ['自動更新', '自社が更新', 'クライアントが更新'], default: null, example: '自動更新' },
            { id: 'batch_delay', level: 'detail', label: '夜間バッチ遅延時の扱い', type: 'select', options: ['完了まで業務開始を待つ', 'スキップして業務開始', '都度判断'], default: null, example: '都度判断', showIf: { id: 'batch', not: 'なし' } }
        ]
    },
    security: {
        title: 'セキュリティ要件',
        defaultMode: 'basic',
        fields: [
            { id: 'auth', level: 'basic', label: '認証方式', type: 'select', options: ['ID/Passwordのみ', 'ID/Password+MFA', 'SSO(SAML/OIDC)', 'SSO+MFA', 'パスキー(FIDO2)'], default: null },
            { id: 'mfa_method', level: 'detail', label: 'MFAの認証手段', type: 'select', options: ['SMS・メールのワンタイムパスワード', '認証アプリ(TOTP)', 'プッシュ通知', 'パスキー・FIDOセキュリティキー'], default: null, example: 'パスキー・FIDOセキュリティキー', showIf: { id: 'auth', in: ['ID/Password+MFA', 'SSO+MFA'] } },
            { id: 'admin_ip', level: 'detail', label: '管理画面のIP制限', type: 'select', options: ['なし', 'あり'], default: null, example: 'なし' },
            { id: 'pw_length', level: 'detail', label: 'パスワード最小文字数 (文字)', type: 'number', min: 8, max: 64, default: null, example: 12 },
            { id: 'pw_charset', level: 'detail', label: 'パスワードの複雑性ルール(文字種の要件)', type: 'select', options: ['英数字', '英数字+記号', '大小英字・数字・記号すべて', '複雑性ルールを課さない(長さ・漏えい照合を重視)'], default: null, example: '複雑性ルールを課さない(長さ・漏えい照合を重視)' },
            { id: 'pw_rotation', level: 'detail', label: 'パスワードの定期変更', type: 'select', options: ['定期変更しない(漏えい・侵害の疑い時のみ)', '90日ごと', '180日ごと', '1年ごと'], default: null, example: '定期変更しない(漏えい・侵害の疑い時のみ)' },
            { id: 'lockout', level: 'basic', label: 'ロックアウト基準', type: 'select', options: ['なし', '3回失敗でロック', '5回失敗でロック', '10回失敗でロック'], default: null },
            { id: 'rbac', level: 'basic', label: '権限管理', type: 'select', options: ['権限分けなし', '2ロール(管理者・一般)', '3ロール以上', '細粒度(画面・API単位)'], default: null },
            { id: 'network_model', level: 'detail', label: 'ネットワーク・アクセス制御の考え方', type: 'select', options: ['境界防御(社内ネットワークは信頼)', 'セグメント分離(最小限の通信のみ許可)', 'ゼロトラスト(常に検証)'], default: null, example: 'セグメント分離(最小限の通信のみ許可)' },
            { id: 'encryption', level: 'basic', label: '暗号化範囲', type: 'multi-select', options: ['通信時(TLS)', 'DB保存時(TDE)', 'アプリ層での暗号化', 'バックアップの暗号化'], default: null },
            { id: 'crypto_mgmt', level: 'detail', label: '暗号・証明書の管理', type: 'select', options: ['特に管理していない', '証明書の一覧を管理し、有効期限を監視', '上記に加え、暗号方式・暗号スイートを年1回見直す'], default: null, example: '上記に加え、暗号方式・暗号スイートを年1回見直す' },
            { id: 'tls_min', level: 'detail', label: 'TLSの最低バージョン', type: 'select', options: ['TLS 1.2以上', 'TLS 1.3のみ'], default: null, example: 'TLS 1.2以上' },
            { id: 'vuln_scan', level: 'basic', label: '脆弱性診断', type: 'select', options: ['実施しない', 'リリース前に1回', 'リリース前+年1回'], default: null },
            { id: 'vuln_scan_by', level: 'detail', label: '診断の実施主体', type: 'select', options: ['内製', '外部ベンダー'], default: null, example: '外部ベンダー', showIf: { id: 'vuln_scan', not: '実施しない' } },
            { id: 'vendor_mgmt', level: 'detail', label: '委託先・サプライヤーの管理', type: 'select', options: ['特に実施しない', '契約で安全管理措置を規定', '契約規定に加え、定期的に監査・評価する'], default: null, example: '契約規定に加え、定期的に監査・評価する' },
            { id: 'ai_usage', level: 'detail', label: 'AI/LLM機能の利用', type: 'select', options: ['利用しない', '社内業務での利用のみ', '顧客向け機能に組み込む'], default: null, example: '社内業務での利用のみ' },
            { id: 'ai_controls', level: 'detail', label: 'AI/LLM利用時のセキュリティ対策', type: 'multi-select', options: ['プロンプトインジェクション対策', '出力の検証・フィルタリング', '入力データの機密区分管理', 'AIの権限最小化・重要操作の人間承認'], default: null, example: ['プロンプトインジェクション対策', '出力の検証・フィルタリング'], showIf: { id: 'ai_usage', in: ['社内業務での利用のみ', '顧客向け機能に組み込む'] } },
            { id: 'child_data', level: 'detail', label: '16歳未満の個人情報の取扱い', type: 'select', options: ['取り扱わない', '取り扱う(法定代理人の関与を設計に含める)', '取り扱う(対応は未定)'], default: null, example: '取り扱わない' },
            { id: 'compliance', level: 'basic', label: '適用法令・基準', type: 'multi-select', options: ['個人情報保護法', 'PCI DSS v4.0.1', 'FISC安全対策基準(第14版)', 'ISMAP', 'ISO27001:2022(ISMS)', '社内セキュリティポリシー', '該当なし'], default: null }
        ]
    },
    migration: {
        title: '移行性要件',
        defaultMode: 'basic',
        fields: [
            { id: 'migration_needed', level: 'basic', label: '移行の有無', type: 'select', options: ['なし(新規構築)', 'あり'], default: null },
            { id: 'migration_scope', level: 'detail', label: '移行対象データ範囲', type: 'select', options: ['マスタのみ', 'マスタ+直近1年', 'マスタ+直近3年', '全件'], default: null, example: 'マスタ+直近3年', showIf: { id: 'migration_needed', equals: 'あり' } },
            { id: 'cutover', level: 'basic', label: '切り替え方式', type: 'select', options: ['一括切り替え', '段階移行', '並行稼働'], default: null, showIf: { id: 'migration_needed', equals: 'あり' } },
            { id: 'cutover_downtime', level: 'basic', label: '切り替え時の許容停止時間 (時間)', type: 'number', min: 0, default: null, showIf: { id: 'migration_needed', equals: 'あり' } },
            { id: 'rehearsal', level: 'basic', label: '移行リハーサル回数 (回)', type: 'number', min: 0, max: 5, default: null, showIf: { id: 'migration_needed', equals: 'あり' } }
        ]
    },
    environment: {
        title: 'システム環境要件',
        defaultMode: 'basic',
        fields: [
            { id: 'browsers', level: 'basic', label: '対応PCブラウザ', type: 'multi-select', options: ['Chrome', 'Edge', 'Safari', 'Firefox'], default: null },
            { id: 'mobile', level: 'basic', label: 'スマートフォン対応', type: 'select', options: ['対応しない', 'レスポンシブWeb', 'ネイティブアプリ'], default: null },
            { id: 'integration', level: 'basic', label: '外部システム連携', type: 'select', options: ['なし', 'あり'], default: null },
            { id: 'integ_method', level: 'detail', label: '連携方式', type: 'select', options: ['REST API', 'SFTP・ファイル連携', 'メッセージキュー', 'DB直接連携'], default: null, example: 'REST API', showIf: { id: 'integration', equals: 'あり' } },
            { id: 'integ_retry', level: 'detail', label: '自動リトライ回数 (回)', type: 'number', min: 0, max: 5, default: null, example: 3, showIf: { id: 'integration', equals: 'あり' } },
            { id: 'integ_timeout', level: 'detail', label: '連携タイムアウト (秒)', type: 'number', min: 1, default: null, example: 30, showIf: { id: 'integration', equals: 'あり' } },
            { id: 'integ_failure', level: 'basic', label: '外部連携先ダウン時の挙動', type: 'select', options: ['エラー表示', 'キュー蓄積後に自動再送', '手動リカバリ'], default: null, showIf: { id: 'integration', equals: 'あり' } },
            { id: 'timezone', level: 'detail', label: 'タイムゾーン', type: 'select', options: ['JST統一', 'DBはUTC・画面はJST'], default: null, example: 'JST統一' },
            { id: 'charset', level: 'detail', label: '文字コード', type: 'select', options: ['UTF-8', 'UTF-8(絵文字対応)', 'Shift_JIS(レガシー連携用)'], default: null, example: 'UTF-8' },
            { id: 'green_it', level: 'detail', label: '環境負荷(省エネ・カーボン)への配慮', type: 'select', options: ['考慮しない', 'データセンター・リージョンの再エネ比率やPUEを考慮', 'CO2排出量を計測・報告する'], default: null, example: 'データセンター・リージョンの再エネ比率やPUEを考慮' }
        ]
    }
};
