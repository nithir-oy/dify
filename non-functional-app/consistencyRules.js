/**
 * 整合性チェックルール
 *
 * check(params) は simulatorParams 相当のオブジェクトを受け取り、
 * 問題があればメッセージ文字列、なければ null を返す。
 *
 * ■ 重要
 *   params には「未入力・非表示(対象外)の項目は null」の状態で渡される。
 *   null は「不明」として扱い、不明な項目が絡む判定は行わない(警告を出さない)。
 *   ※ null !== 'なし' は true になるため、必ず known() で未入力を除外すること。
 */
const consistencyRules = (function () {
    function known(v) {
        return v !== null && v !== undefined && v !== '' && !(Array.isArray(v) && v.length === 0);
    }
    function has(arr, v) {
        return Array.isArray(arr) && arr.indexOf(v) !== -1;
    }
    // 適用基準の判定は前方一致(例: 'PCI DSS v4.0.1' → 'PCI DSS')。版表記を変えてもルールが壊れないようにする
    function std(arr, name) {
        return Array.isArray(arr) && arr.some(function (x) { return String(x).indexOf(name) === 0; });
    }

    // バックアップ間隔(時間) / RPO(時間) / RTO(時間)
    var BACKUP_HOURS = { '取得しない': Infinity, '日次': 24, '日次差分+週次フル': 24, '1時間ごと': 1, '継続的(ログ連続退避)': 0 };
    var RPO_HOURS = { '0(直前まで)': 0, '5分前': 5 / 60, '1時間前': 1, '24時間前(日次バックアップ時点)': 24 };
    var RTO_HOURS = { '15分以内': 0.25, '1時間以内': 1, '4時間以内': 4, '8時間以内': 8, '24時間以内': 24 };

    return [
        {
            name: '可用性目標と冗長化の整合性',
            check: function (p) {
                if (known(p.uptime) && known(p.redundancy) && p.uptime >= 99.99 && p.redundancy === '単一構成') {
                    return '稼働率99.99%以上の場合、冗長構成が必要です。';
                }
                return null;
            }
        },
        {
            name: 'DR要件と冗長構成の整合性',
            check: function (p) {
                if (known(p.dr) && known(p.redundancy) && p.dr !== 'なし' && p.redundancy === '単一構成') {
                    return 'DR(災害対策)を行う場合、本番環境の冗長化も推奨されます。';
                }
                return null;
            }
        },
        {
            name: 'RTOと冗長構成の整合性',
            check: function (p) {
                if (known(p.rto) && known(p.redundancy) && RTO_HOURS[p.rto] !== undefined && RTO_HOURS[p.rto] <= 1 && p.redundancy === '単一構成') {
                    return 'RTO ' + p.rto + ' を単一構成で満たすのは困難です。冗長構成を検討してください。';
                }
                return null;
            }
        },
        {
            name: 'RTOとバックアップの整合性',
            check: function (p) {
                if (known(p.rto) && known(p.backup) && RTO_HOURS[p.rto] !== undefined && RTO_HOURS[p.rto] <= 1 && p.backup === '取得しない') {
                    return 'バックアップを取得しない設定では、RTO ' + p.rto + ' を満たす復旧ができません。';
                }
                return null;
            }
        },
        {
            name: 'RPOとバックアップ頻度の整合性',
            check: function (p) {
                if (known(p.rpo) && known(p.backup) && RPO_HOURS[p.rpo] !== undefined && BACKUP_HOURS[p.backup] !== undefined
                    && BACKUP_HOURS[p.backup] > RPO_HOURS[p.rpo]) {
                    return 'RPO「' + p.rpo + '」に対してバックアップ頻度「' + p.backup + '」では間隔が長すぎます。';
                }
                return null;
            }
        },
        {
            name: 'DRとバックアップ保管場所の整合性',
            check: function (p) {
                if (known(p.dr) && known(p.backup_location) && p.dr !== 'なし' && p.backup_location === '同一リージョン') {
                    return 'DRを行う場合、バックアップは別リージョン(遠隔地)に保管してください。';
                }
                return null;
            }
        },
        {
            name: 'サービス提供時間と運用体制の整合性',
            check: function (p) {
                if (known(p.service_hours) && known(p.support_hours) && p.service_hours === '24時間365日' && p.support_hours === '平日日中') {
                    return '24時間365日のサービスに対し、運用サポート時間が平日日中のみです。';
                }
                return null;
            }
        },
        {
            name: '夜間・休日の障害対応の整合性',
            check: function (p) {
                if (known(p.offhours_response) && p.offhours_response === '翌営業日対応'
                    && ((known(p.service_hours) && p.service_hours === '24時間365日') || (known(p.uptime) && p.uptime >= 99.99))) {
                    return '24時間365日運用または稼働率99.99%以上の場合、夜間・休日の障害を翌営業日対応にすることは目標と矛盾します。';
                }
                return null;
            }
        },
        {
            name: '利用者数の整合性',
            check: function (p) {
                if (known(p.dau) && known(p.users_registered) && p.dau > p.users_registered) {
                    return 'DAU(' + p.dau + '名)が登録ユーザー数(' + p.users_registered + '名)を上回っています。';
                }
                if (known(p.concurrent) && known(p.dau) && p.concurrent > p.dau) {
                    return 'ピーク時同時接続数(' + p.concurrent + ')がDAU(' + p.dau + '名)を上回っています。値を再確認してください。';
                }
                return null;
            }
        },
        {
            name: '拡張戦略と負荷の整合性',
            check: function (p) {
                if (known(p.scaling) && known(p.concurrent) && p.scaling === '固定構成' && p.concurrent >= 2000) {
                    return '同時接続数2,000以上で固定構成では、ピーク時の性能を確保できない恐れがあります。';
                }
                return null;
            }
        },
        {
            name: '負荷テストの整合性',
            check: function (p) {
                if (known(p.loadtest_env) && known(p.concurrent) && p.loadtest_env === '実施しない' && p.concurrent >= 1000) {
                    return '同時接続数1,000以上で負荷テストを実施しない設定になっています。';
                }
                return null;
            }
        },
        {
            name: '認証方式とロックアウトの整合性',
            check: function (p) {
                if (known(p.auth) && known(p.lockout) && p.auth.indexOf('ID/Password') === 0 && p.lockout === 'なし') {
                    return 'ID/Password認証でロックアウト基準がありません。総当たり攻撃への対策が必要です。';
                }
                return null;
            }
        },
        {
            name: '法令・基準と認証方式の整合性',
            check: function (p) {
                if (known(p.auth) && known(p.compliance) && p.auth === 'ID/Passwordのみ'
                    && (std(p.compliance, 'PCI DSS') || std(p.compliance, 'FISC') || std(p.compliance, 'ISMAP'))) {
                    return '適用基準(PCI DSS / FISC / ISMAP)に対して、ID/Passwordのみの認証は不十分です。多要素認証を検討してください。';
                }
                if (known(p.auth) && known(p.compliance) && p.auth === 'SSO(SAML/OIDC)' && std(p.compliance, 'PCI DSS')) {
                    return 'PCI DSS v4.0.1 では、カード会員データ環境へのすべてのアクセスに多要素認証が必要です。SSOのみで運用する場合は、IdP側でMFAを必須にするか「SSO+MFA」を選択してください。';
                }
                return null;
            }
        },
        {
            name: '法令・基準と暗号化範囲の整合性',
            check: function (p) {
                if (known(p.encryption) && known(p.compliance) && !has(p.encryption, 'DB保存時(TDE)')
                    && (std(p.compliance, 'PCI DSS') || std(p.compliance, 'FISC'))) {
                    return '適用基準(PCI DSS / FISC)では、保存データ(DB)の暗号化が求められます。';
                }
                return null;
            }
        },
        {
            name: '通信暗号化の整合性',
            check: function (p) {
                if (known(p.encryption) && !has(p.encryption, '通信時(TLS)')) {
                    return '暗号化範囲に通信時(TLS)が含まれていません。';
                }
                return null;
            }
        },
        {
            name: '選択肢の排他性',
            check: function (p) {
                if (known(p.compliance) && has(p.compliance, '該当なし') && p.compliance.length > 1) {
                    return '適用法令・基準で「該当なし」と他の項目が同時に選択されています。';
                }
                if (known(p.sla_exclusion) && has(p.sla_exclusion, '免責なし') && p.sla_exclusion.length > 1) {
                    return '外部サービス障害の免責範囲で「免責なし」と他の項目が同時に選択されています。';
                }
                return null;
            }
        },
        {
            name: '稼働率と計画停止の整合性',
            check: function (p) {
                if (known(p.uptime) && known(p.planned_downtime) && p.uptime >= 99.99 && p.planned_downtime !== 'なし') {
                    return '稼働率99.99%以上(年間停止許容 約52分)で計画停止「' + p.planned_downtime + '」があります。計画停止を稼働率の算定対象外とするか、無停止リリースを検討してください。';
                }
                return null;
            }
        },
        {
            name: '連携タイムアウトと応答速度の整合性',
            check: function (p) {
                if (known(p.integ_timeout) && known(p.response) && p.integ_timeout * 1000 <= p.response) {
                    return '連携タイムアウト(' + p.integ_timeout + '秒)が目標応答速度(' + p.response + 'ms)以下です。';
                }
                return null;
            }
        },
        {
            name: 'PCI DSSとログ保存期間の整合性',
            check: function (p) {
                if (known(p.log_retention) && known(p.compliance) && p.log_retention === '90日' && std(p.compliance, 'PCI DSS')) {
                    return 'PCI DSS v4.0.1 では、監査ログを12か月保持し、直近3か月は即時に参照できることが求められます。';
                }
                return null;
            }
        },
        {
            name: 'FISC・ISMAPとログ保存期間の整合性',
            check: function (p) {
                if (known(p.log_retention) && known(p.compliance) && p.log_retention === '90日'
                    && (std(p.compliance, 'FISC') || std(p.compliance, 'ISMAP'))) {
                    return 'FISC・ISMAPでは、ログの保存期間を自組織のリスク評価と規程に基づいて定める必要があります。90日とする根拠を確認してください。';
                }
                return null;
            }
        },
        {
            name: 'バックアップ設定の整合性',
            check: function (p) {
                if (known(p.backup) && p.backup === '取得しない' && (known(p.backup_retention) || known(p.backup_location))) {
                    return 'バックアップを「取得しない」設定のまま、保存期間または保管場所が指定されています。';
                }
                return null;
            }
        },
        {
            name: 'MFA認証手段と金融系基準の整合性',
            check: function (p) {
                if (known(p.mfa_method) && known(p.compliance) && p.mfa_method === 'SMS・メールのワンタイムパスワード' && std(p.compliance, 'FISC')) {
                    return '金融庁は、フィッシング耐性のある多要素認証(パスキー等)を推奨しており、SMS・メールのワンタイムパスワードは中継型フィッシングに弱いとされています。FISC安全対策基準(第14版)を適用する場合は、認証手段の見直しを検討してください。';
                }
                return null;
            }
        },
        {
            name: 'パスワード長の整合性(NIST SP 800-63B-4)',
            check: function (p) {
                if (known(p.auth) && known(p.pw_length) && p.auth === 'ID/Passwordのみ' && p.pw_length < 15) {
                    return 'NIST SP 800-63B-4 では、パスワード単独の認証は15文字以上を求めています(MFA併用時は8文字以上)。';
                }
                return null;
            }
        },
        {
            name: 'パスワード定期変更の整合性',
            check: function (p) {
                if (known(p.pw_rotation) && known(p.auth) && p.pw_rotation.indexOf('定期変更しない') !== 0 && p.auth !== 'ID/Passwordのみ') {
                    return 'NIST SP 800-63B-4 はパスワードの定期的な変更の強制を求めていません。MFA・SSO・パスキーを併用している場合は、定期変更の必要性を再検討してください。';
                }
                return null;
            }
        },
        {
            name: 'ISMAPとネットワーク設計の整合性',
            check: function (p) {
                if (known(p.network_model) && known(p.compliance) && p.network_model.indexOf('境界防御') === 0 && std(p.compliance, 'ISMAP')) {
                    return 'ISMAP管理基準(2024年7月改定)では、ネットワークの分離・セグメント化が例示されています。境界防御のみの設計は、セグメント分離やゼロトラストの考え方で見直しを検討してください。';
                }
                return null;
            }
        },
        {
            name: 'PCI DSSと暗号・証明書管理の整合性',
            check: function (p) {
                if (known(p.crypto_mgmt) && known(p.compliance) && p.crypto_mgmt === '特に管理していない' && std(p.compliance, 'PCI DSS')) {
                    return 'PCI DSS v4.0.1 では、暗号スイート・プロトコルの12か月ごとの見直し(要件12.3.3)や、信頼できる鍵・証明書の一覧管理(要件4.2.1.1)が求められます。';
                }
                return null;
            }
        },
        {
            name: '委託先管理の整合性',
            check: function (p) {
                if (known(p.vendor_mgmt) && known(p.compliance) && p.vendor_mgmt === '特に実施しない'
                    && (std(p.compliance, '個人情報保護法') || std(p.compliance, 'FISC') || std(p.compliance, 'ISO27001') || std(p.compliance, 'ISMAP'))) {
                    return '適用する法令・基準(個人情報保護法・FISC・ISO27001・ISMAP)では、委託先・サプライヤーの管理が重視されています。契約での安全管理措置の規定や、定期的な評価を検討してください。';
                }
                return null;
            }
        },
        {
            name: 'AI/LLM利用時の対策の整合性',
            check: function (p) {
                if (known(p.ai_usage) && known(p.ai_controls) && p.ai_usage === '顧客向け機能に組み込む' && !has(p.ai_controls, 'プロンプトインジェクション対策')) {
                    return '顧客向けにAI/LLMを組み込む場合は、プロンプトインジェクション対策が必要です(OWASP Top 10 for LLM Applications)。';
                }
                return null;
            }
        },
        {
            name: '16歳未満の個人情報の整合性',
            check: function (p) {
                if (known(p.child_data) && known(p.compliance) && p.child_data === '取り扱う(対応は未定)' && std(p.compliance, '個人情報保護法')) {
                    return '個人情報保護法の2026年改正(2026年7月公布)には、16歳未満の個人情報に関する規律が含まれます。法定代理人の関与を設計に含めることを検討してください。';
                }
                return null;
            }
        },
        {
            name: '移行リハーサルの整合性',
            check: function (p) {
                if (known(p.rehearsal) && p.rehearsal === 0) {
                    return '移行リハーサルが0回です。最低1回の実施を推奨します。';
                }
                return null;
            }
        }
    ];
})();
