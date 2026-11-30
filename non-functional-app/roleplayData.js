/**
 * ヒアリング演習(ロールプレイ) データ  ※フェーズ1: 台本型(LLMなし)
 *
 * 構成
 *   RP_CATEGORIES : 質問カードのタブ
 *   RP_TOPICS     : ヒアリングのトピック(14)。fields = シミュレーター(demoData.js)の項目ID
 *   RP_CARDS      : 共通の質問カード(広く聞く6 / 具体的に確認14 / 予算・要約・誘導質問)
 *   RP_SCENARIOS  : シナリオ(クライアントの性格ごと)。truth = クライアントの本当の要件(正解)
 *
 * シナリオの resp(回答)の書き方
 *   { text, revealTopics:['impact','dr'] }  … そのトピックの truth を「確認済みの要件」としてメモに記録
 *   { text, reveals:{項目ID:値}, wish:['項目ID'] } … 値を直接指定。wish は「希望(要調整)」扱い
 *   note … メモ欄に残す補足 / revealTopics が空なら要件は記録されない(雑談・曖昧な回答)
 *
 * ルール: truth は consistencyRules.js の警告が0件になること(roleplay のテストで検証)
 */
const RP_CATEGORIES = ['可用性', '性能・拡張性', '運用・保守性', 'セキュリティ', '移行性', 'システム環境', 'その他'];

const RP_TOPICS = {
    hours:      { label: 'サービス提供時間・計画停止', cat: '可用性', fields: ['service_hours', 'planned_downtime'], key: ['service_hours', 'planned_downtime'] },
    impact:     { label: '停止・データ損失の影響(稼働率・RTO・RPO)', cat: '可用性', fields: ['uptime', 'rto', 'rpo'], key: ['uptime', 'rto', 'rpo'] },
    dr:         { label: '災害対策・バックアップ', cat: '可用性', fields: ['redundancy', 'dr', 'backup', 'backup_retention', 'backup_location'], key: ['redundancy', 'dr', 'backup'] },
    users:      { label: '利用者数・ピーク・増加見込み', cat: '性能・拡張性', fields: ['users_registered', 'dau', 'concurrent', 'peak_timing', 'growth', 'scaling'], key: ['dau', 'concurrent', 'scaling'] },
    speed:      { label: '応答速度・帳票の重い処理', cat: '性能・拡張性', fields: ['response', 'response_basis', 'report_response', 'report_async'], key: ['response', 'report_response'] },
    data:       { label: 'バッチ処理・データ量と保管期間', cat: '性能・拡張性', fields: ['batch', 'batch_deadline', 'data_growth', 'data_years'], key: ['batch', 'data_growth', 'data_years'] },
    support:    { label: '障害時の対応時間帯・監視・通知', cat: '運用・保守性', fields: ['support_hours', 'offhours_response', 'monitoring', 'alert_channel', 'alert_latency'], key: ['support_hours', 'offhours_response', 'alert_latency'] },
    log:        { label: '操作履歴・ログの保存', cat: '運用・保守性', fields: ['log_types', 'log_retention'], key: ['log_retention'] },
    auth:       { label: 'ログイン方法・権限管理', cat: 'セキュリティ', fields: ['auth', 'mfa_method', 'lockout', 'rbac'], key: ['auth', 'lockout', 'rbac'] },
    dataclass:  { label: '扱う情報の種類・暗号化', cat: 'セキュリティ', fields: ['encryption', 'child_data'], key: ['encryption', 'child_data'] },
    compliance: { label: '適用法令・業界基準・脆弱性診断', cat: 'セキュリティ', fields: ['compliance', 'vuln_scan', 'vuln_scan_by'], key: ['compliance', 'vuln_scan'] },
    migration:  { label: '既存システムからの移行', cat: '移行性', fields: ['migration_needed', 'migration_scope', 'cutover', 'cutover_downtime', 'rehearsal'], key: ['migration_needed', 'migration_scope', 'cutover', 'cutover_downtime'] },
    env:        { label: '利用端末・ブラウザ', cat: 'システム環境', fields: ['browsers', 'mobile'], key: ['browsers', 'mobile'] },
    integration:{ label: '外部システム連携', cat: 'システム環境', fields: ['integration', 'integ_method', 'integ_failure'], key: ['integration', 'integ_method', 'integ_failure'] }
};

const RP_CARDS = [
    // ---- 広く聞く(オープン質問) ----
    { id: 'o_avail', cat: '可用性', kind: 'open', text: '可用性(システムの止まりにくさ)について、ご要望や心配事を教えてください' },
    { id: 'o_perf', cat: '性能・拡張性', kind: 'open', text: '性能や利用規模(速さ・利用者数)について、ご要望や心配事を教えてください' },
    { id: 'o_ops', cat: '運用・保守性', kind: 'open', text: '運用・保守(障害対応・監視・ログ)について、ご要望や心配事を教えてください' },
    { id: 'o_sec', cat: 'セキュリティ', kind: 'open', text: 'セキュリティについて、ご要望や心配事を教えてください' },
    { id: 'o_mig', cat: '移行性', kind: 'open', text: '既存のシステムやデータの引き継ぎについて、ご事情を教えてください' },
    { id: 'o_env', cat: 'システム環境', kind: 'open', text: '利用環境や、他のシステムとのつながりについて、ご事情を教えてください' },
    // ---- 具体的に確認する ----
    { id: 'hours', cat: '可用性', kind: 'spec', topic: 'hours', text: 'サービスを利用する曜日・時間帯と、計画停止してよい時間帯を教えてください' },
    { id: 'impact', cat: '可用性', kind: 'spec', topic: 'impact', text: 'システムが止まったりデータが失われたりすると、業務や売上にどんな影響が出ますか？どのくらいの時間・範囲なら許容できますか？' },
    { id: 'dr', cat: '可用性', kind: 'spec', topic: 'dr', text: '大規模な障害や災害が起きたとき、どこまで備える必要がありますか？バックアップの保管についてもお聞かせください' },
    { id: 'users', cat: '性能・拡張性', kind: 'spec', topic: 'users', text: '利用者数(登録数・1日の利用者・同時利用)と、アクセスが集中する時期、今後の増加見込みを教えてください' },
    { id: 'speed', cat: '性能・拡張性', kind: 'spec', topic: 'speed', text: '画面表示や操作の速さについて、利用者が不満を感じる目安はありますか？時間のかかる集計や帳票はありますか？' },
    { id: 'data', cat: '性能・拡張性', kind: 'spec', topic: 'data', text: '夜間・月次などの一括処理や、データ量の増加と保管期間の想定を教えてください' },
    { id: 'support', cat: '運用・保守性', kind: 'spec', topic: 'support', text: '障害時の対応時間帯(夜間・休日)や、監視・通知の要望を教えてください' },
    { id: 'log', cat: '運用・保守性', kind: 'spec', topic: 'log', text: '操作履歴やアクセスログを、何を・どのくらいの期間残す必要がありますか？' },
    { id: 'auth', cat: 'セキュリティ', kind: 'spec', topic: 'auth', text: 'ログインの方法や、利用者ごとの権限分けについて、ご要望を教えてください' },
    { id: 'dataclass', cat: 'セキュリティ', kind: 'spec', topic: 'dataclass', text: 'システムで扱う情報の種類(個人情報・決済情報・未成年のデータなど)と、その保護の考え方を教えてください' },
    { id: 'compliance', cat: 'セキュリティ', kind: 'spec', topic: 'compliance', text: '守る必要がある法令・業界基準・社内ルールはありますか？(個人情報保護法、PCI DSS、FISC、ISMAPなど)' },
    { id: 'migration', cat: '移行性', kind: 'spec', topic: 'migration', text: '既存システムからのデータ移行はありますか？ある場合、移行する範囲・切り替え方法・停止できる時間を教えてください' },
    { id: 'env', cat: 'システム環境', kind: 'spec', topic: 'env', text: '利用する端末・ブラウザ(スマホ対応を含む)を教えてください' },
    { id: 'integration', cat: 'システム環境', kind: 'spec', topic: 'integration', text: '他のシステム(会計・基幹・決済など)との連携はありますか？連携の方法と、連携先が止まった時の扱いも教えてください' },
    // ---- その他(予算・要約) ----
    { id: 'budget', cat: 'その他', kind: 'budget', text: 'ご予算と納期の目安を教えてください' },
    { id: 'summary', cat: 'その他', kind: 'summary', text: 'ここまでの内容を復唱して、認識に相違がないか確認させてください' },
    // ---- 誘導質問(使うと本音を引き出せない) ----
    { id: 'lead_avail', cat: '可用性', kind: 'trap', text: '稼働率は最高水準の99.99%にしておけば安心ですよね？' },
    { id: 'lead_perf', cat: '性能・拡張性', kind: 'trap', text: '性能は、特に問題ないですよね？今のままで大丈夫でしょうか？' },
    { id: 'lead_sec', cat: 'セキュリティ', kind: 'trap', text: 'セキュリティは、一般的な対策で十分ですよね？' }
];

// ---- 共通の定数 ----
const RP_MON5 = ['死活監視', 'リソース監視', 'ログ監視', 'APM(性能監視)', '外形監視(URL)'];
const RP_LOG4 = ['アクセスログ', 'アプリエラーログ', '操作監査ログ', 'DBクエリログ'];
const RP_ENC4 = ['通信時(TLS)', 'DB保存時(TDE)', 'アプリ層での暗号化', 'バックアップの暗号化'];

const RP_SCENARIOS = [
    // ============================================================
    // シナリオ1: 曖昧型 ―― 「止まらないように」「速く」しか言わないクライアント
    // ============================================================
    {
        id: 's1', no: 1, title: 'ECサイト全面リニューアル', tag: '曖昧型', difficulty: 1, turnLimit: 18, budgetMonthly: null,
        persona: { name: '佐藤 美咲', role: 'EC事業部 部長', icon: '🧑‍💼', trait: 'ITは詳しくない。「止まらないように」「速く」など抽象的に話す。業務の言葉で具体的に聞かれると答えられる。' },
        brief: ['アパレル通販会社(従業員約300名)の自社ECサイトを作り直します。', 'セール期間に売上が集中し、先月は半日つながらなくなる障害がありました。', '決済はクレジットカード。新サイトは来年のセール前までに公開したい意向です。'],
        mission: { title: '抽象的な要望を、数値目標に落とし込む', items: [
            { label: '止まった時の影響から、稼働率・復旧時間・データ損失の許容を聞き出す', cards: ['impact'], pts: 9, ok: '「止まらないように」を、業務への影響(売上損失)の面から聞き出し、稼働率・RTO・RPOに落とし込めました。', ng: '「止まらないように」は、そのままでは要件になりません。止まった時の影響と許容時間を聞いて、稼働率・RTO・RPOに具体化しましょう。' },
            { label: '「速く」を、応答時間の目安に具体化する', cards: ['speed'], pts: 8, ok: '「速く」を、応答時間の目標(200ms・95パーセンタイル)に具体化できました。', ng: '「速く」だけでは性能要件になりません。利用者が不満を感じる目安を聞いて、応答時間の目標に具体化しましょう。' },
            { label: 'セール時の集中アクセスを、数字で把握する', cards: ['users'], pts: 8, ok: '利用者数とセール時の同時アクセス(5,000)を把握し、負荷の見積もりができる状態になりました。', ng: 'セール時の同時アクセス数を確認していません。性能要件と構成(自動拡張など)の前提になる重要な数字です。' }
        ] },
        insight: '「止まらないように」「速く」のような抽象的な要望は、業務への影響(損失額・許容できる時間)を聞くことで、稼働率・RTO・RPO・応答時間といった数値に落とし込めます。まず広く聞いて背景を把握し、そのあとに業務の言葉で具体化する流れが有効です。',
        intro: 'うちのECサイトを作り直したいの。今のサイトは、セールのたびに重くなるし、先月は半日つながらなくて本当に大変だったのよ。新しいサイトは、とにかく止まらないようにして、速くして、安全にしてほしいわ。細かいことはよく分からないから、そこはうまくやってちょうだい。',
        weights: { hours: 2, impact: 3, dr: 2, users: 3, speed: 3, data: 1, support: 2, log: 1, auth: 2, dataclass: 2, compliance: 3, migration: 2, env: 1, integration: 2 },
        truth: {
            service_hours: '24時間365日', planned_downtime: 'なし',
            uptime: 99.99, rto: '15分以内', rpo: '5分前',
            redundancy: 'マルチリージョン', dr: 'ホットスタンバイ(Active-Active)', backup: '継続的(ログ連続退避)', backup_retention: '90日', backup_location: '別リージョン(遠隔地)',
            users_registered: 1000000, dau: 100000, concurrent: 5000, peak_timing: ['常時', 'キャンペーン・セール時', '季節要因'], growth: '200%', scaling: '自動スケールアウト',
            response: 200, response_basis: '95パーセンタイル', report_response: 10, report_async: '非同期バッチ化する',
            batch: '日次のみ', batch_deadline: '始業前(7:00)', data_growth: 500, data_years: 5,
            support_hours: '24時間365日', offhours_response: '常駐・即時対応', monitoring: RP_MON5, alert_channel: ['メール', 'Slack・Teams', '電話・SMS'], alert_latency: '即時',
            log_types: RP_LOG4, log_retention: '3年',
            auth: 'ID/Password+MFA', mfa_method: '認証アプリ(TOTP)', lockout: '5回失敗でロック', rbac: '3ロール以上',
            encryption: RP_ENC4, child_data: '取り扱わない',
            compliance: ['個人情報保護法', 'PCI DSS v4.0.1'], vuln_scan: 'リリース前+年1回', vuln_scan_by: '外部ベンダー',
            migration_needed: 'あり', migration_scope: 'マスタ+直近3年', cutover: '段階移行', cutover_downtime: 4, rehearsal: 2,
            browsers: ['Chrome', 'Edge', 'Safari', 'Firefox'], mobile: 'レスポンシブWeb',
            integration: 'あり', integ_method: 'REST API', integ_failure: 'キュー蓄積後に自動再送'
        },
        trapReply: 'えっ、そうなの？ あなたがそう言うなら、それでいいんじゃない？ 任せるわ。',
        summaryReplies: { low: 'えっ、もう終わり？ まだ聞いてもらってないことが、いろいろありそうなんだけど…', ok: 'うんうん、だいたいそんな感じよ。じゃあ、その方向でお願いね。' },
        resp: {
            o_avail: { text: 'そりゃあもう、止まったら困るのよ。特にセールの最中は絶対に止まってほしくないわ。先月みたいなのは二度とごめんよ。' },
            o_perf: { text: 'セールの日はアクセスがすごいの。サイトが重いってお客様からクレームがくるから、とにかくサクサク動くようにしてちょうだい。' },
            o_ops: { text: '障害が起きたらすぐ気づいて、すぐ直してほしいわ。夜中でもね。でも、詳しいことはそっちで決めてよ。' },
            o_sec: { text: 'お客様のカード情報とか個人情報が漏れたら大変だから、安全にしてね。どこまでやればいいかはよく分からないわ。' },
            o_mig: { text: '今のサイトのお客様や注文のデータは、新しいサイトでも使えるようにしたいわね。やり方はお任せするわ。' },
            o_env: { text: 'お客様はほとんどスマホで買い物してるわ。あと、決済とか配送の会社とかとつながってるけど、仕組みはよく分からないの。' },
            hours: { text: 'うちは24時間いつでも買えるのが売りなの。夜中に買う人も多いのよ。だから基本は止めたくないわ。システムの都合で止めるのはナシでお願い。', revealTopics: ['hours'] },
            impact: { text: 'セール中に1時間止まると、数千万円の売上が飛ぶわ。止まっても15分以内には戻してほしいし、注文データが消えるのは絶対ダメ。直前の5分くらいまでならなんとか…ってところかしら。年間でも、合計で1時間も止まったら困るわ。', revealTopics: ['impact'] },
            dr: { text: '地震とかで拠点が被害にあっても、別の場所ですぐ動かせるようにしてほしいわ。データのバックアップも、ずっと取り続けて、遠くの場所にも置いてね。昔のデータは3か月分くらい戻せればいいかしら。', revealTopics: ['dr'] },
            users: { text: '会員は今100万人くらいかな。普段は1日10万人くらいが見に来るわ。セールの時は同時に5千人くらいが一気にアクセスするの。普段から夜は混むわね。来年から3年で倍くらいに増やしたいわ。負荷が増えたら自動で増やせると嬉しいけど。', revealTopics: ['users'] },
            speed: { text: 'ページが開くのに2秒もかかると、お客様は帰っちゃうって聞いたわ。0.2秒くらいで表示できるのが理想ね。ほぼ全員のお客様にそうなってほしいわ。売上の集計は10秒くらいで出れば十分よ。重いときは、後でメールで送ってくれてもいいわ。', revealTopics: ['speed'] },
            data: { text: '毎晩、売上や在庫の集計をするわ。朝の7時までには終わっててほしいわね。データはどんどん増えて、年に500GBくらいかしら。5年くらいは残しておきたいの。', revealTopics: ['data'] },
            support: { text: 'セール中は夜中でも、誰かがすぐ対応してほしいわ。サーバーの動きも、お客様が見ている画面も、全部ちゃんと見ててね。異常があったらすぐ連絡がくるようにして。メールだけだと気づかないから、チャットや電話にも。', revealTopics: ['support'] },
            log: { text: '誰が何をしたかとか、エラーの記録とか、後から調べられるように全部残してほしいわ。3年くらい残せば安心かしら？', revealTopics: ['log'] },
            auth: { text: 'お客様のログインは、パスワードだけだと心配だから、スマホのアプリで確認するもうひと手間をつけて。何回も間違えたらロックしてね(5回くらい)。社内の人は、管理者・運営・カスタマーサポートの3種類くらいで見られる範囲を分けたいわ。', revealTopics: ['auth'] },
            dataclass: { text: 'お客様の住所や電話番号、あとクレジットカード番号も扱うわ。通信もデータベースもバックアップも、全部ちゃんと暗号化してね。子供向けの商品じゃないから、未成年の情報は特に気にしてないわ。', revealTopics: ['dataclass'] },
            compliance: { text: 'カード番号を扱うから、カード会社のルール(PCIなんとか)があるって聞いたわ。あと個人情報保護法ね。公開する前と年1回は、外の専門会社にセキュリティの診断をしてもらうようにって言われてるわ。', revealTopics: ['compliance'] },
            migration: { text: '今のサイトのお客様情報と、過去3年分の注文データは持ち越したいわ。一気に切り替えるのは怖いから、段階的にやってほしい。切り替えの時は4時間くらいなら止まってもいいわ。事前に2回くらいはリハーサルしてね。', revealTopics: ['migration'] },
            env: { text: 'お客様はスマホが多いから、スマホで見やすくしてね。専用アプリは今回は考えてないわ。パソコンは、ChromeとEdgeとSafariとFirefoxくらいかしら。', revealTopics: ['env'] },
            integration: { text: '決済会社や配送会社、在庫の基幹システムとつなぐわ。ネットを使った仕組みでやり取りするそうよ。つながらないときは、注文を一旦ためておいて、復旧したら自動で再送してほしいわ。', revealTopics: ['integration'] },
            budget: { text: '予算は…そんなに細かく決めてないのよ。いいものを作ってほしいわ。納期は、来年のセール前までにはお願いね。', note: '予算: 未確定 / 納期: 来年のセール前' }
        },
        extraCards: []
    },

    // ============================================================
    // シナリオ2: 聞かれないと言わない型 ―― 「特にありません」と答える担当者
    // ============================================================
    {
        id: 's2', no: 2, title: '子育て給付金のオンライン申請ポータル', tag: '聞かれないと言わない型', difficulty: 2, turnLimit: 18, budgetMonthly: null,
        persona: { name: '田中 浩一', role: '国の機関 課長補佐', icon: '🧑‍💻', trait: '実直だがITは不慣れ。聞かれたことには答えるが、自分からは話さない。広い質問には「特にありません」と答えがち。' },
        brief: ['国の機関が運営する、子育て世帯向け給付金のオンライン申請ポータルを新規に構築します。', '現在は紙の申請書が中心で、職員の事務負担が大きくなっています。', '申請者は保護者。申請書には、保護者とお子さんの情報が含まれます。'],
        mission: { title: '聞かないと出てこない重要な要件を見つける', items: [
            { label: '適用される法令・基準(政府のクラウド要件など)を確認する', cards: ['compliance'], pts: 7, ok: '政府系の要件(ISMAP登録クラウドの利用など)を聞き出せました。クラウドや事業者の選定に直結する重要な要件です。', ng: '適用基準を確認できていません。国の機関のシステムでは、ISMAP登録クラウドの利用など、構成や事業者の選定を左右する要件があります。' },
            { label: '扱う情報の種類(16歳未満の子どもの情報)を確認する', cards: ['dataclass'], pts: 6, ok: '16歳未満のお子さんの情報を扱うことを聞き出し、法定代理人(保護者)の関与を設計に含める必要が分かりました。', ng: '扱う情報の種類を確認できていません。子どもの情報を扱う場合、法定代理人の関与など設計に影響する要件があります。' },
            { label: '既存システムからの移行を確認する', cards: ['migration'], pts: 6, ok: '既存の申請システム・電子化データの移行(直近3年・並行稼働・リハーサル3回)を聞き出せました。', ng: '「特にありません」の裏に、既存システムのデータ移行がありました。移行の有無は、広く聞くだけでなく具体的に確認しましょう。' },
            { label: '他システムとの連携を確認する', cards: ['integration'], pts: 6, ok: '他の国のシステムとの夜間ファイル連携(失敗時は自動再送)を聞き出せました。', ng: '他システムとの連携を確認できていません。連携方式・失敗時の扱いは、設計・テストの前提になります。' }
        ] },
        insight: 'クライアントが「特にありません」と答えても、要件がないとは限りません。法令・基準、扱うデータの種類、既存システムとの連携・移行は、具体的に聞かないと出てこないことが多い領域です。広い質問のあとに、具体例を挙げて確認する習慣が大切です。',
        intro: '給付金の申請をオンラインでできるようにしたいんです。紙の申請書が多くて、職員の負担が大きくて…。要件は特にないので、一般的なものでお願いします。',
        weights: { hours: 2, impact: 3, dr: 2, users: 2, speed: 1, data: 1, support: 2, log: 2, auth: 2, dataclass: 3, compliance: 3, migration: 3, env: 1, integration: 3 },
        truth: {
            service_hours: '24時間365日', planned_downtime: '年数回(連休中)',
            uptime: 99.95, rto: '4時間以内', rpo: '1時間前',
            redundancy: 'マルチAZ', dr: 'ウォームスタンバイ', backup: '1時間ごと', backup_retention: '1年以上', backup_location: '別リージョン(遠隔地)',
            users_registered: 200000, dau: 10000, concurrent: 1500, peak_timing: ['月末・締日', '季節要因'], growth: '150%', scaling: '自動スケールアウト',
            response: 1000, response_basis: '95パーセンタイル', report_response: 20, report_async: '非同期バッチ化する',
            batch: '日次のみ', batch_deadline: '始業前(7:00)', data_growth: 200, data_years: 10,
            support_hours: '平日日中+緊急時24時間受付', offhours_response: 'オンコール(通知のみ)', monitoring: RP_MON5, alert_channel: ['メール', '電話・SMS'], alert_latency: '5分以内',
            log_types: RP_LOG4, log_retention: '5年以上',
            auth: 'ID/Password+MFA', mfa_method: 'SMS・メールのワンタイムパスワード', lockout: '3回失敗でロック', rbac: '細粒度(画面・API単位)',
            encryption: RP_ENC4, child_data: '取り扱う(法定代理人の関与を設計に含める)',
            compliance: ['個人情報保護法', 'ISMAP', 'ISO27001:2022(ISMS)'], vuln_scan: 'リリース前+年1回', vuln_scan_by: '外部ベンダー',
            migration_needed: 'あり', migration_scope: 'マスタ+直近3年', cutover: '並行稼働', cutover_downtime: 8, rehearsal: 3,
            browsers: ['Chrome', 'Edge', 'Safari', 'Firefox'], mobile: 'レスポンシブWeb',
            integration: 'あり', integ_method: 'SFTP・ファイル連携', integ_failure: 'キュー蓄積後に自動再送'
        },
        trapReply: 'ええ、そうですね。その認識で大丈夫だと思います。(担当者は詳しく把握していない様子です)',
        summaryReplies: { low: 'あの、これだけで足りますか？ 他に必要なことがあれば、聞いてください。', ok: 'はい、その内容で認識は合っています。よろしくお願いします。' },
        resp: {
            o_avail: { text: '特に厳しい要望はありません。一般的なWebサービスと同じくらいで結構です。' },
            o_perf: { text: '申請の締切前は混むかもしれませんが、特に要望はありません。普通に使えれば。' },
            o_ops: { text: '運用は、職員で見られる範囲でお願いします。特にありません。' },
            o_sec: { text: 'セキュリティは、一般的な対策をしていただければ、特にありません。' },
            o_mig: { text: '移行ですか？ 今は紙が中心なので…特にありません。' },
            o_env: { text: '利用環境は…特にありません。普通のパソコンとスマホで見られれば。' },
            hours: { text: 'ああ、そういうことですか。保護者の方は夜や休日に申請することが多いので、24時間365日使えるようにしたいです。メンテナンスは、年に数回、連休中の停止なら許されると思います。', revealTopics: ['hours'] },
            impact: { text: '申請期限の直前に止まると、申請できなかった方からの問い合わせが殺到します。4時間以内に復旧できれば、なんとか対応できます。直前1時間ぶんのデータが失われても、再入力をお願いできるかと…。年間でも、合計で数時間以内に収めたいです。', revealTopics: ['impact'] },
            dr: { text: '災害時の備えは、国の指針で必要だと言われています。別の場所に待機環境を用意して、数時間で切り替えられればと。バックアップは1時間ごとに取って、1年以上保管します。遠い場所にも保管したいです。', revealTopics: ['dr'] },
            users: { text: '対象の保護者は約20万人です。1日の利用は1万人くらいで、締切前は同時に1,500人ほど集中しそうです。月末と年度の節目が混みます。今後は5割ほど増える見込みです。混んだら自動で増やせると助かります。', revealTopics: ['users'] },
            speed: { text: '入力画面は1秒以内に反応すれば十分だと思います。ほとんどの人(95%)がそうなれば。職員が見る集計帳票は20秒くらいで、重ければバッチで後から受け取る形で構いません。', revealTopics: ['speed'] },
            data: { text: '毎晩、申請データを集計するバッチがあって、朝7時には終わっていてほしいです。データは年200GBくらい増えて、10年は保存する決まりです。', revealTopics: ['data'] },
            support: { text: '平日の日中は、職員が対応します。夜間・休日に止まった時は、連絡が来て対応を始められればよいです(常駐までは求めません)。監視は一通り、通知はメールと電話で、5分以内にお願いします。', revealTopics: ['support'] },
            log: { text: '国の規則で、操作の記録を5年以上保存する必要があります。誰が何をしたかが分かる記録は、全部残してください。', revealTopics: ['log'] },
            auth: { text: '申請者はIDとパスワードに加えて、携帯に届く確認コードを使う形でお願いします。3回間違えたらロックです。職員は、画面ごとに細かく権限を分けたいです。', revealTopics: ['auth'] },
            dataclass: { text: '申請書には、保護者と、お子さんの氏名・生年月日・住所が入ります。16歳未満のお子さんの情報なので、保護者の同意や確認の流れを入れたいです。保存も通信も、バックアップも暗号化してください。', revealTopics: ['dataclass'] },
            compliance: { text: '実は、政府の仕組みで、利用するクラウドはISMAPに登録されたものに限るんです。個人情報保護法はもちろん、ISOの認証を持つ事業者であること、とも言われています。脆弱性診断は、公開前と年1回、外部の専門会社でお願いします。', revealTopics: ['compliance'] },
            migration: { text: 'あ、そういえば。今の古い申請システムと、紙の申請書を電子化したデータがあります。直近3年分のデータを移したいです。新旧を並行して動かして、段階的に切り替える予定です。切り替えは8時間以内、リハーサルは3回お願いしたいです。', revealTopics: ['migration'] },
            env: { text: '保護者はスマホで申請する方が多いと思います。専用アプリは作りません。職員のパソコンは、Chrome、Edge、Safari、Firefoxで確認できれば。', revealTopics: ['env'] },
            integration: { text: '住民情報などを管理している、他の国のシステムと、毎晩ファイルでやり取りする必要があります。受け取れなかった時は、ためておいて自動で再送してください。', revealTopics: ['integration'] },
            budget: { text: '予算は決まっていますが、仕様次第で調整できます。納期は、年度内の運用開始です。', note: '予算: 仕様次第で調整可 / 納期: 年度内の運用開始' }
        },
        extraCards: []
    },

    // ============================================================
    // シナリオ3: 予算制約型 ―― 「最高水準で、でも安く」
    // ============================================================
    {
        id: 's3', no: 3, title: 'BtoB勤怠SaaSの基盤再構築', tag: '予算制約型', difficulty: 2, turnLimit: 20, budgetMonthly: 600000,
        persona: { name: '鈴木 健', role: '経営企画部長 兼 サービス責任者', icon: '💼', trait: 'コストに厳しい。「最高水準で」と言いつつ、予算の上限がある。条件を示して提案すれば、納得して決めてくれる。' },
        brief: ['BtoB向け勤怠・工数管理SaaSの基盤を作り直します。契約企業は約500社です。', '顧客とはSLA(契約上の稼働率)を結んでいます。', '競合が高い稼働率をうたい始め、社内でも「最高水準にしたい」という声があります。'],
        mission: { title: '予算内で、契約上の必要水準を満たす案を提案して合意する', items: [
            { label: '予算の上限を確認する', cards: ['budget'], pts: 5, ok: 'インフラ運用費の上限(月額60万円)を確認できました。', ng: '予算の上限を確認していません。要望どおりの構成が予算に収まるかを判断できません。' },
            { label: '契約上のSLAと、社内の希望(社長の希望)を確認する', cards: ['impact'], pts: 5, ok: '契約SLAは99.9%、社長の希望は99.99%・復旧15分以内であることを把握できました。', ng: '契約上の必要水準(SLA)と社内の希望を確認していません。「最高水準」の中身が分からないままでは、提案の根拠が持てません。' },
            { label: '予算内で必要水準を満たす案(99.9%・マルチAZ・DRなし)を提案する', cards: ['prop_a'], pts: 15, ok: '「99.9%・マルチAZ・DRなし(バックアップは別リージョン)」の案で合意できました。予算内で、契約上の水準も満たしています。', ng: '予算内で必要水準を満たす案を提案できていません。要望のまま進めると、予算を超える構成になります。複数の案をコストと一緒に示しましょう。' }
        ] },
        insight: '要望が「最高水準」でも、予算と、契約上の必要水準(SLA)の両方を確認することが大切です。コストの目安を添えて複数の案を示し、クライアントが選べる形にすると、納得感のある合意に近づけます。',
        intro: 'うちのSaaSの基盤を作り直したい。競合に負けないように、最高水準の信頼性で作りたいんだ。ただ、コストはできるだけ抑えたい。うまくバランスを取ってほしい。',
        weights: { hours: 2, impact: 3, dr: 3, users: 2, speed: 1, data: 1, support: 2, log: 1, auth: 2, dataclass: 1, compliance: 2, migration: 2, env: 1, integration: 2 },
        truth: {
            service_hours: '24時間365日', planned_downtime: '月1回(夜間)',
            uptime: 99.9, rto: '1時間以内', rpo: '1時間前',
            redundancy: 'マルチAZ', dr: 'なし', backup: '1時間ごと', backup_retention: '30日', backup_location: '別リージョン(遠隔地)',
            users_registered: 50000, dau: 5000, concurrent: 800, peak_timing: ['始業・昼休み', '月末・締日'], growth: '200%', scaling: '自動スケールアウト',
            response: 500, response_basis: '95パーセンタイル', report_response: 15, report_async: '非同期バッチ化する',
            batch: '日次のみ', batch_deadline: '始業前(7:00)', data_growth: 100, data_years: 7,
            support_hours: '平日日中+緊急時24時間受付', offhours_response: 'オンコール(通知のみ)', monitoring: RP_MON5, alert_channel: ['メール', 'Slack・Teams'], alert_latency: '5分以内',
            log_types: ['アクセスログ', 'アプリエラーログ', '操作監査ログ'], log_retention: '1年',
            auth: 'SSO(SAML/OIDC)', lockout: '5回失敗でロック', rbac: '細粒度(画面・API単位)',
            encryption: ['通信時(TLS)', 'DB保存時(TDE)', 'バックアップの暗号化'], child_data: '取り扱わない',
            compliance: ['個人情報保護法', 'ISO27001:2022(ISMS)'], vuln_scan: 'リリース前+年1回', vuln_scan_by: '外部ベンダー',
            migration_needed: 'あり', migration_scope: '全件', cutover: '段階移行', cutover_downtime: 2, rehearsal: 2,
            browsers: ['Chrome', 'Edge', 'Safari'], mobile: 'レスポンシブWeb',
            integration: 'あり', integ_method: 'REST API', integ_failure: 'キュー蓄積後に自動再送'
        },
        trapReply: 'ああ、そうだね。安く済むなら、それでいいよ。(予算や契約上の水準は確認できていません)',
        summaryReplies: { low: 'まだ決めきれていないところが、多い気がするな。', ok: 'うん、その整理でいい。社長にもそう説明するよ。' },
        resp: {
            o_avail: { text: '競合に負けないよう、最高水準の可用性でお願いしたい。止まらないのが一番だよ。ただ、コストはできるだけ抑えたいけどね。' },
            o_perf: { text: 'お客様をお待たせしない、速いシステムにしたい。でも、サーバー費は無駄にしたくないな。' },
            o_ops: { text: '運用は少人数で回したい。自動化できるところは自動化して、人件費は抑えたいね。' },
            o_sec: { text: 'お客様の大事なデータを預かっているから、しっかり守りたい。必要なことは言ってほしい。' },
            o_mig: { text: '今の基盤から新しい基盤へ、お客様のデータを引き継ぐ必要があるよ。' },
            o_env: { text: 'お客様の他のシステムとも連携しているから、そのあたりも考えてほしい。' },
            hours: { text: 'お客様は24時間使えるのが前提だよ。ただ、リリースやメンテナンスのために、月1回、夜間に短く止めるのは契約上も許されてる。', revealTopics: ['hours'] },
            impact: { text: '顧客との契約上のSLAは、今は99.9%だよ。でも競合が99.99%をうたい始めてね。社長は「99.99%で、復旧は15分以内、データは直前5分前まで戻せるように」と言っているんだ。', reveals: { uptime: 99.99, rto: '15分以内', rpo: '5分前' }, wish: ['uptime', 'rto', 'rpo'], note: '契約SLA: 99.9% / 社長の希望: 99.99%・復旧15分以内・データは5分前まで' },
            dr: { text: '災害対策は、社長は別のリージョンで即時に切り替えられるホットスタンバイを希望してる。バックアップも常に取り続けて、別の場所に90日分ほしいと言っているよ。', reveals: { redundancy: 'マルチリージョン', dr: 'ホットスタンバイ(Active-Active)', backup: '継続的(ログ連続退避)', backup_retention: '90日', backup_location: '別リージョン(遠隔地)' }, wish: ['redundancy', 'dr', 'backup', 'backup_retention', 'backup_location'] },
            users: { text: '契約企業は約500社で、登録ユーザーは約5万人。1日の利用は約5千人で、ピークは朝の始業時と昼休み、月末の勤怠締めのときで、同時800人くらいだね。3年で倍に増やしたい。負荷に応じて自動で増減できれば、コストの無駄がなくていいな。', revealTopics: ['users'] },
            speed: { text: '画面は0.5秒以内が目標。ほとんど(95%)のリクエストでね。月次の集計は15秒くらいで、重いときは後から受け取る形でいいよ。', revealTopics: ['speed'] },
            data: { text: '夜間に日次のバッチがあって、朝7時までに終わること。データは年100GBくらい増えて、7年は保存したい。', revealTopics: ['data'] },
            support: { text: '夜間・休日は、通知が来て対応を始める体制(オンコール)で十分。常駐は人件費がかかるからね。平日の日中はサポートがいる。通知はメールとチャットで、5分以内に。監視は一通りやってほしい。', revealTopics: ['support'] },
            log: { text: 'アクセスログ、エラーログ、操作の記録を残して、1年保存できれば十分。ストレージ費用もかさむから、3年も5年も要らないよ。', revealTopics: ['log'] },
            auth: { text: '顧客企業のIDと連携するSSOにしたい。ロックは5回失敗で。権限は、画面やAPIごとに細かく分けたい。', revealTopics: ['auth'] },
            dataclass: { text: '従業員の勤怠情報(個人情報)を扱うよ。未成年は対象外。通信も、保存データも、バックアップも暗号化する。', revealTopics: ['dataclass'] },
            compliance: { text: '個人情報保護法と、顧客から求められているISO27001:2022認証の運用だね。脆弱性診断は、リリース前と年1回、外部に頼む。', revealTopics: ['compliance'] },
            migration: { text: '今の基盤から、全データを新基盤へ移す。顧客ごとに段階的に切り替える方式で。切り替え時の停止は2時間まで、リハーサルは2回やりたい。', revealTopics: ['migration'] },
            env: { text: 'パソコンはChrome、Edge、Safari。スマホはレスポンシブ対応で十分だよ。', revealTopics: ['env'] },
            integration: { text: 'お客様の人事・給与システムと、REST APIで連携する。相手が落ちているときは、一旦ためて自動で再送する。', revealTopics: ['integration'] },
            budget: { text: 'インフラの運用費は、月額60万円が上限だ。社長の絶対条件でね。開発期間は半年を考えてる。', meta: { budgetMonthly: 600000 }, note: '予算上限: インフラ運用費 月額60万円 / 開発期間: 約半年' },
            prop_a: { text: '…それなら月60万円以内に収まるし、顧客との契約(SLA 99.9%)も満たせるね。社長にはその案で説明するよ。', revealTopics: ['impact', 'dr'], note: '合意: 稼働率99.9%・マルチAZ・DRなし(バックアップは別リージョンに保管)' },
            prop_b: { text: 'うーん、それは魅力的だけど、60万円の上限を超えてしまうね。社長にも説明できる金額じゃないな。' },
            prop_c: { text: '安いのは助かるけど、顧客との契約は99.9%だから、それだと違約になってしまうよ。' }
        },
        extraCards: [
            { id: 'prop_a', cat: '可用性', kind: 'prop', requires: ['budget', 'impact'], lockHint: '先に予算と、稼働率の考え方を確認しましょう', text: '【提案A】稼働率99.9%・マルチAZ構成・DRなし(バックアップは別リージョンに保管)にする案です。月額30〜60万円が目安です' },
            { id: 'prop_b', cat: '可用性', kind: 'prop', requires: ['budget', 'impact'], lockHint: '先に予算と、稼働率の考え方を確認しましょう', text: '【提案B】稼働率99.99%・マルチリージョン・ホットスタンバイにする案です。月額50〜120万円が目安です' },
            { id: 'prop_c', cat: '可用性', kind: 'prop', requires: ['budget', 'impact'], lockHint: '先に予算と、稼働率の考え方を確認しましょう', text: '【提案C】稼働率99.0%・単一構成にして、コストを最小にする案です。月額8〜15万円が目安です' }
        ]
    },

    // ============================================================
    // シナリオ4: 矛盾型 ―― 部署ごとの要望をそのまま伝えてくる
    // ============================================================
    {
        id: 's4', no: 4, title: '地方銀行の融資審査支援システム刷新', tag: '矛盾型', difficulty: 3, turnLimit: 20, budgetMonthly: null,
        persona: { name: '高橋 誠', role: '情報システム部 課長', icon: '🏦', trait: 'ITに詳しい。営業店・本部・リスク管理など各部署の要望を、そのまま伝えてくる。要望同士が矛盾していても気づいていない。' },
        brief: ['地方銀行の、営業店で使う融資審査支援システムを刷新します。', '営業店、本部の審査部門、システム部門、リスク管理部門から要望が集まっています。', '部署ごとの要望には食い違いがあるようです。聞き出した内容を、整理して要件にまとめてください。'],
        mission: { title: '矛盾する要望を見つけて、解消する', items: [
            { label: '可用性の要望(稼働率と計画停止)を突き合わせて確認する', cards: ['chk_ha'], pts: 12, ok: '稼働率99.99%と、月1回の夜間計画停止が両立しないことを見つけ、計画停止なし(無停止リリース)で合意できました。', ng: '稼働率99.99%の目標と、月1回の夜間計画停止は両立しません。聞いた内容を突き合わせて確認できていません。' },
            { label: '認証の要望(使いやすさとFISC準拠)を突き合わせて確認する', cards: ['chk_auth'], pts: 13, ok: 'FISC準拠の要請と、ID/Passwordのみという営業店の希望が食い違うことを見つけ、パスキー認証で合意できました。', ng: 'FISC安全対策基準への準拠が必要なのに、認証がID/Passwordのみという要望が残っています。聞いた内容を突き合わせて確認できていません。' }
        ] },
        insight: '部署ごとの要望をそのまま集めると、稼働率と計画停止、認証の強さと使いやすさのように、矛盾した要件が混ざります。聞いた内容を突き合わせて確認し、優先順位を合意することが、要件定義の重要な仕事です。',
        intro: '営業店、本部、リスク管理で、要望がバラバラでね。とりあえず、全部の要望をそのまま伝えるから、整理してもらえるかな。',
        weights: { hours: 2, impact: 3, dr: 2, users: 1, speed: 1, data: 1, support: 2, log: 2, auth: 3, dataclass: 2, compliance: 3, migration: 2, env: 1, integration: 2 },
        truth: {
            service_hours: '24時間365日', planned_downtime: 'なし',
            uptime: 99.99, rto: '15分以内', rpo: '5分前',
            redundancy: 'マルチAZ', dr: 'ウォームスタンバイ', backup: '継続的(ログ連続退避)', backup_retention: '1年以上', backup_location: '別リージョン(遠隔地)',
            users_registered: 3000, dau: 2000, concurrent: 600, peak_timing: ['始業・昼休み', '月末・締日'], growth: '150%', scaling: '手動スケール',
            response: 1000, response_basis: '95パーセンタイル', report_response: 30, report_async: '非同期バッチ化する',
            batch: '日次+月次', batch_deadline: '始業前(7:00)', data_growth: 300, data_years: 10,
            support_hours: '24時間365日', offhours_response: '常駐・即時対応', monitoring: RP_MON5, alert_channel: ['メール', '電話・SMS'], alert_latency: '即時',
            log_types: RP_LOG4, log_retention: '5年以上',
            auth: 'パスキー(FIDO2)', lockout: '5回失敗でロック', rbac: '細粒度(画面・API単位)',
            encryption: RP_ENC4, child_data: '取り扱わない',
            compliance: ['FISC安全対策基準(第14版)', '個人情報保護法', 'ISO27001:2022(ISMS)'], vuln_scan: 'リリース前+年1回', vuln_scan_by: '外部ベンダー',
            migration_needed: 'あり', migration_scope: '全件', cutover: '段階移行', cutover_downtime: 8, rehearsal: 3,
            browsers: ['Chrome', 'Edge'], mobile: '対応しない',
            integration: 'あり', integ_method: 'メッセージキュー', integ_failure: 'キュー蓄積後に自動再送'
        },
        trapReply: 'うーん…まあ、そうですね。(部署ごとの要望の食い違いは、まだ整理されていません)',
        summaryReplies: { low: 'まだ、部署の要望を全部は伝えきれていないよ。', ok: 'ありがとう、整理が進んだね。この内容で各部署と調整するよ。' },
        resp: {
            o_avail: { text: '営業店は夜も休日も使いたい、本部は止めないでほしい、運用側は月に1回メンテで止めたい…と、立場でいろいろ言っているよ。' },
            o_perf: { text: '融資審査の画面は、待たされるとクレームになるから、速くしたいね。' },
            o_ops: { text: '運用は24時間体制を強化したい、という声と、コストを抑えたいという声があるね。' },
            o_sec: { text: 'リスク管理部門は厳格に、営業店は簡単に、と、正反対のことを言っているんだ。' },
            o_mig: { text: '今の審査システムから、過去の案件データを引き継ぎたいと思っているよ。' },
            o_env: { text: '営業店の端末は決まったブラウザで、基幹系や外部の機関とも連携するよ。' },
            hours: { text: '営業店は休日や夜間も使いたいから、24時間365日。ただ、システム部門の運用方針で、毎月1回、夜間にメンテナンス停止する前提になってるんだ。', reveals: { service_hours: '24時間365日', planned_downtime: '月1回(夜間)' }, wish: ['planned_downtime'] },
            impact: { text: '上からは、稼働率99.99%以上と言われてる。復旧は15分以内、データは直前の5分前まで戻せること、という指示だよ。', revealTopics: ['impact'] },
            dr: { text: '災害時は、別の場所のウォームスタンバイ環境に切り替えたい。バックアップは常時取って、1年以上、遠隔地にも置く。', revealTopics: ['dr'] },
            users: { text: '利用者は行員約3,000人で、1日の利用は2,000人くらい。ピークは朝の始業と昼休み、月末の決算前で、同時600人。3年で5割増えそう。台数は、必要に応じて手動で増やす運用でいいよ。', revealTopics: ['users'] },
            speed: { text: '画面は1秒以内に反応してほしい。ほとんど(95%)でね。審査の帳票は30秒くらいで、重い時は非同期で後から受け取る形でいいよ。', revealTopics: ['speed'] },
            data: { text: '夜間に日次と月次のバッチがあって、朝7時までに終わること。データは年300GBくらい増えて、10年保存だよ。', revealTopics: ['data'] },
            support: { text: '24時間365日、常駐で即時対応する体制にしたい。通知はメールと電話ですぐに。監視は全部。', revealTopics: ['support'] },
            log: { text: '監査用に、アクセス・エラー・操作・DBクエリの全種類を、5年以上保存したい。', revealTopics: ['log'] },
            auth: { text: '営業店からは、端末ごとの手間を増やしたくないから、ID/Passwordだけの簡単なログインにしてほしいと言われてるんだ。ロックは10回失敗でいいかな。権限は、画面やAPIごとに細かく分けたい。', reveals: { auth: 'ID/Passwordのみ', lockout: '10回失敗でロック', rbac: '細粒度(画面・API単位)' }, wish: ['auth', 'lockout'] },
            dataclass: { text: '融資先の個人・法人の情報や、財務情報を扱うよ。通信、DB、アプリ層、バックアップを全部暗号化する。未成年は扱わない。', revealTopics: ['dataclass'] },
            compliance: { text: 'リスク管理部門からは、FISC安全対策基準の第14版に準拠するよう言われてる。もちろん個人情報保護法と、ISO27001:2022認証の運用も。診断は、リリース前と年1回、外部の専門会社で。', revealTopics: ['compliance'] },
            migration: { text: '今の審査システムから、全案件データを移す。段階移行で、切り替え時の停止は8時間まで、リハーサルは3回。', revealTopics: ['migration'] },
            env: { text: '営業店の端末は、ChromeとEdgeだけ。スマホは対応しないよ。', revealTopics: ['env'] },
            integration: { text: '基幹系や、外部の信用情報機関とは、メッセージキューで連携する。つながらない時は、ためて自動で再送する。', revealTopics: ['integration'] },
            budget: { text: '予算は承認済みだけど、細かい制約はまだこれからだね。納期は2年後の稼働を想定してる。', note: '予算: 承認済み(詳細は未確定) / 納期: 2年後の稼働' },
            chk_ha: { text: 'あ、本当だ。99.99%と、月1回の夜間停止は両立しないね…。上の指示は99.99%だから、計画停止はやめて、止めずにリリースできる方式を前提にしよう。その分コストは増えるけど、承認を取るよ。', reveals: { planned_downtime: 'なし' }, note: '合意: 計画停止なし(無停止リリース方式)を前提にする' },
            chk_auth: { text: 'なるほど、FISC準拠だとID/Passwordだけだと弱いね。営業店の手間を増やさずに強くできるなら、パスキーでいこう。ロックは5回失敗にしておくよ。', reveals: { auth: 'パスキー(FIDO2)', lockout: '5回失敗でロック' }, note: '合意: パスキー認証を採用する(営業店の手間を抑えつつFISC準拠)' }
        },
        extraCards: [
            { id: 'chk_ha', cat: 'その他', kind: 'check', requires: ['hours', 'impact'], lockHint: '先に、可用性に関する要望(利用時間・停止の影響)を聞きましょう', text: 'ここまでに聞いた、可用性に関する要望を突き合わせて、食い違いがないか確認する' },
            { id: 'chk_auth', cat: 'その他', kind: 'check', requires: ['auth', 'compliance'], lockHint: '先に、認証と、守る基準に関する要望を聞きましょう', text: 'ここまでに聞いた、認証・セキュリティに関する要望を突き合わせて、食い違いがないか確認する' }
        ]
    },

    // ============================================================
    // シナリオ5: 現行踏襲型 ―― 「今と同じで」と答えるクライアント
    // ============================================================
    {
        id: 's5', no: 5, title: '購買・在庫管理システムのリプレース', tag: '現行踏襲型', difficulty: 2, turnLimit: 18, budgetMonthly: null,
        persona: { name: '山本 恵子', role: '総務部 課長(現行システムの利用部門)', icon: '👩‍🏭', trait: '現行システムの利用者で、技術的な仕様は知らない。何を聞かれても「今と同じで」と答えがち。現行の実績や困りごとを具体的に聞くと、答えてくれる。' },
        brief: ['製造業(従業員約2,000名)の購買・在庫管理システムを、老朽化のためリプレースします。', '現行システムは10年以上使われており、設計書はほとんど残っていません。', '利用部門は「今のシステムと同じように使えること」を求めています。'],
        mission: { title: '「今と同じ」を、現行の実績と改善点に分けて数値化する', items: [
            { label: '現行システムの利用状況・性能の実績(数字)を確認する', cards: ['cur_usage'], pts: 8, ok: '現行の実績(利用者数・同時利用・応答時間・夜間バッチの終了時刻)を数字で把握でき、「今と同じ」を数値の要件に置き換えられました。', ng: '「今と同じ」だけでは要件になりません。現行システムの実績(利用者数、応答時間、データ量など)を確認して、数字にしましょう。' },
            { label: '過去の障害・停止と、その時の影響を確認する', cards: ['cur_incident'], pts: 8, ok: '過去1年の停止の履歴と業務への影響(復旧に約8時間、前日のデータまでしか戻せなかった)を確認でき、稼働率・復旧時間の目標を現実的に決められました。', ng: '現行の障害履歴を確認していません。許容できる停止時間は、過去の障害での影響から具体的に決められます。' },
            { label: '現行の困りごと・改善希望を確認し、「引き継ぐ点」と「改善する点」を切り分ける', cards: ['cur_pain'], pts: 9, ok: '「今と同じ」の裏にあった改善希望(画面の遅さ、夜間バッチの遅れ、障害の気づきの遅さなど)を聞き出し、現行値を改善後の目標に置き換えられました。', ng: '現行の困りごと・改善希望を確認していません。「今と同じ」のまま進めると、現行の不満点まで引き継いでしまいます。' }
        ] },
        insight: '「今と同じで」は要件ではありません。現行システムの実績(利用状況・障害・運用)を数字で調べ、そのまま引き継ぐ点と改善する点を切り分けて合意することが大切です。現行の困りごとは、新システムの要件の宝庫です。',
        intro: '10年使ってきた購買・在庫の管理システムを、新しくすることになったの。基本的には、今と同じように使えればいいのよ。特に変えてほしいところは…そうね、あまりないわ。今と同じでお願いします。',
        weights: { hours: 2, impact: 3, dr: 2, users: 3, speed: 3, data: 2, support: 2, log: 1, auth: 2, dataclass: 1, compliance: 2, migration: 3, env: 1, integration: 2 },
        truth: {
            service_hours: '平日拡張(8:00〜22:00)', planned_downtime: '月1回(夜間)',
            uptime: 99.5, rto: '4時間以内', rpo: '24時間前(日次バックアップ時点)',
            redundancy: 'マルチAZ', dr: 'なし', backup: '日次差分+週次フル', backup_retention: '90日', backup_location: '別リージョン(遠隔地)',
            users_registered: 2000, dau: 1200, concurrent: 300, peak_timing: ['始業・昼休み', '月末・締日'], growth: '100%(増加なし)', scaling: '固定構成',
            response: 1000, response_basis: '95パーセンタイル', report_response: 30, report_async: '非同期バッチ化する',
            batch: '日次+月次', batch_deadline: '始業前(7:00)', data_growth: 80, data_years: 10,
            support_hours: '平日日中', offhours_response: '翌営業日対応', monitoring: ['死活監視', 'リソース監視', 'ログ監視'], alert_channel: ['メール', 'Slack・Teams'], alert_latency: '15分以内',
            log_types: ['アクセスログ', 'アプリエラーログ', '操作監査ログ'], log_retention: '3年',
            auth: 'SSO(SAML/OIDC)', lockout: '5回失敗でロック', rbac: '3ロール以上',
            encryption: ['通信時(TLS)', 'DB保存時(TDE)'], child_data: '取り扱わない',
            compliance: ['個人情報保護法', '社内セキュリティポリシー'], vuln_scan: 'リリース前に1回', vuln_scan_by: '外部ベンダー',
            migration_needed: 'あり', migration_scope: 'マスタ+直近3年', cutover: '一括切り替え', cutover_downtime: 24, rehearsal: 2,
            browsers: ['Chrome', 'Edge'], mobile: '対応しない',
            integration: 'あり', integ_method: 'SFTP・ファイル連携', integ_failure: '手動リカバリ'
        },
        trapReply: 'ええ、そうね。今と同じで問題ないと思うわ。(現行の実績は確認されていません)',
        summaryReplies: { low: 'あの、「今と同じ」ばかり言ってしまったけど、これで大丈夫かしら…。', ok: 'ええ、その内容で合っているわ。ありがとう。' },
        resp: {
            o_avail: { text: '止まったら困るけど…今まで特に問題になったことはないと思うわ。今と同じで大丈夫よ。' },
            o_perf: { text: '今のシステムは、まあ…普通に使えてるわ。今と同じくらいで十分よ。' },
            o_ops: { text: '運用は情シスの人がやってくれてるから、今と同じでいいんじゃないかしら。' },
            o_sec: { text: 'セキュリティは、今のままでも…あ、でも最近、情シスから、シングルサインオンにしたいって言われたわね。' },
            o_mig: { text: '今のデータは、新しいシステムでも使えるようにしてほしいわ。' },
            o_env: { text: 'パソコンで使うだけよ。今と同じ。あと、会計システムとも、ファイルでつないでるわね。' },
            hours: { text: '今と同じでお願いします。細かい時間は…ちょっと分からないわ。' },
            impact: { text: '今と同じでいいわ。そんなに止まってないと思うの…。詳しい数字は、私は分からないわ。' },
            dr: { text: '今と同じでお願い。バックアップは取っているはずだけど、どうなっているかは、情シスに聞かないと…。' },
            users: { text: '今と同じくらいよ。人数は、あまり変わらないと思うわ。' },
            speed: { text: '今と同じで大丈夫よ。…まあ、ちょっと遅いなとは思うけど、そんなものでしょう？' },
            data: { text: '今と同じよ。夜に何かしら動いてるはずだけど、詳しくは分からないわ。' },
            support: { text: '今と同じ体制でお願い。' },
            log: { text: '今と同じでお願いします。ログは…残っているんじゃないかしら。' },
            auth: { text: '情シスからは、全社のシングルサインオン(SSO)に合わせるように言われているわ。ロックは5回失敗で。権限は、管理者・購買担当・閲覧のように、3種類以上に分けたいわ。', revealTopics: ['auth'] },
            dataclass: { text: '取引先の情報や、購買の価格情報を扱うわ。通信とデータベースは、暗号化してほしいわ。未成年の情報は扱わないわよ。', revealTopics: ['dataclass'] },
            compliance: { text: '個人情報保護法と、社内のセキュリティポリシーを守ること。脆弱性診断は、公開前に1回、外部の会社に頼むことになってるわ。', revealTopics: ['compliance'] },
            migration: { text: '今のシステムのマスタ(取引先・品目)と、直近3年分の購買・在庫データは移したいわ。切り替えは一気にやって、停止は24時間までなら大丈夫。リハーサルは2回やってちょうだい。', revealTopics: ['migration'] },
            env: { text: 'ChromeとEdgeのパソコンだけよ。スマホでは使わないわ。', revealTopics: ['env'] },
            integration: { text: '会計システムと、毎晩ファイルでやり取りしてるわ。つながらなかった時は、情シスが手動でやり直してくれるの。', revealTopics: ['integration'] },
            budget: { text: '予算は決まっているけど、詳しくは情シスに聞いてね。納期は、来年度の始めまでよ。', note: '予算: 情シスに確認 / 納期: 来年度の始め' },
            cur_usage: {
                text: '実績ね。情シスに聞いたら、登録は約2,000人で、1日に1,200人くらい使っているって。ピークは朝一と昼休み、あと月末で、同時に300人くらいね。画面は普段2〜3秒かかっていて、集計は1分くらいかかるそうよ。夜間の処理は、朝9時までに終わらないこともあるって。データは年に80GBくらい増えていて、10年分残してるそうよ。人数は今後も増えない予定よ。',
                reveals: { users_registered: 2000, dau: 1200, concurrent: 300, peak_timing: ['始業・昼休み', '月末・締日'], growth: '100%(増加なし)', scaling: '固定構成', response: 3000, response_basis: '平均', report_response: 60, report_async: '同期処理のまま', batch: '日次+月次', batch_deadline: '始業時(9:00)', data_growth: 80, data_years: 10 },
                wish: ['response', 'response_basis', 'report_response', 'report_async', 'batch_deadline'], wishTag: '現行値・要確認',
                note: '現行の実績: 画面の応答 2〜3秒 / 集計 約1分 / 夜間バッチは朝9時までに終わらないことがある'
            },
            cur_incident: {
                text: '去年は大きいのが2回あったわ。サーバーが壊れて、復旧に半日(8時間くらい)かかったのよ。その間、発注ができなくて、現場が大変だったわ。バックアップは、前の日のデータまでしか戻せなかったそうよ。利用は平日の8時から22時までで、メンテナンスで月に1回、夜に止めているわね。稼働率でいうと、99%くらいかしら。',
                reveals: { service_hours: '平日拡張(8:00〜22:00)', planned_downtime: '月1回(夜間)', uptime: 99.0, rto: '8時間以内', rpo: '24時間前(日次バックアップ時点)', redundancy: '単一構成', dr: 'なし', backup: '日次差分+週次フル', backup_retention: '90日', backup_location: '同一リージョン' },
                wish: ['uptime', 'rto', 'redundancy', 'backup_location'], wishTag: '現行値・要確認',
                note: '現行の障害: 去年2回のサーバー故障で復旧に約8時間 / 前日のデータまでしか戻せなかった'
            },
            cur_ops: {
                text: '運用は、情シスが平日の日中だけ見ているわ。夜に何かあっても、翌営業日にならないと対応されないの。サーバーが動いているかの監視だけで、障害に気づくのが遅いのよ。連絡はメールだけで、30分くらいかかることもあるわ。操作の記録は、アクセスとエラーだけを、1年残しているわね。',
                reveals: { support_hours: '平日日中', offhours_response: '翌営業日対応', monitoring: ['死活監視'], alert_channel: ['メール'], alert_latency: '30分以内', log_types: ['アクセスログ', 'アプリエラーログ'], log_retention: '1年' },
                wish: ['monitoring', 'alert_channel', 'alert_latency', 'log_types', 'log_retention'], wishTag: '現行値・要確認',
                note: '現行の運用: 平日日中のみ / 監視は死活のみ / 通知はメールだけ(30分かかることも)'
            },
            cur_pain: {
                text: '実は、困っていることはいろいろあるの。画面が遅くて、1秒くらいで開いてほしいわ。夜間の処理は、朝7時には終わっていてほしい。障害は、もっと早く気づいて、4時間以内には直してほしいわ。サーバー1台だと不安だから、複数台にして、バックアップも遠くに置いてほしい。監視とログも充実させたいの。ログの監視を足して、メールとチャットで15分以内に通知してほしいし、操作の記録も残して3年は保存したいわ。',
                reveals: { response: 1000, response_basis: '95パーセンタイル', report_response: 30, report_async: '非同期バッチ化する', batch_deadline: '始業前(7:00)', uptime: 99.5, rto: '4時間以内', redundancy: 'マルチAZ', backup_location: '別リージョン(遠隔地)', monitoring: ['死活監視', 'リソース監視', 'ログ監視'], alert_channel: ['メール', 'Slack・Teams'], alert_latency: '15分以内', log_types: ['アクセスログ', 'アプリエラーログ', '操作監査ログ'], log_retention: '3年' },
                note: '改善希望: 画面1秒以内 / 夜間処理は朝7時まで / 障害は4時間以内に復旧 / 冗長化と遠隔バックアップ / 監視・ログの強化'
            }
        },
        extraCards: [
            { id: 'cur_usage', cat: '性能・拡張性', kind: 'check', text: '現行システムの実際の利用状況(利用者数・ピーク時の同時利用・画面の応答時間・データ量)を、実績の数字で教えてください' },
            { id: 'cur_incident', cat: '可用性', kind: 'check', text: '現行システムで過去1年に起きた障害や停止と、その時の業務への影響、復旧にかかった時間を教えてください' },
            { id: 'cur_ops', cat: '運用・保守性', kind: 'check', text: '現行システムの運用体制と、運用で困っていることを教えてください' },
            { id: 'cur_pain', cat: 'その他', kind: 'check', text: '現行システムで困っていること、新しいシステムで改善したいことを教えてください' }
        ]
    },

    // ============================================================
    // シナリオ6: 手段指定型 ―― 要件ではなく「手段」を指定してくるクライアント
    // ============================================================
    {
        id: 's6', no: 6, title: '営業支援アプリ(SFA)の新規開発', tag: '手段指定型', difficulty: 3, turnLimit: 20, budgetMonthly: 200000,
        persona: { name: '佐々木 亮', role: '開発部 リーダー', icon: '🧑‍🔧', trait: 'ITに詳しく、要件ではなく手段(技術・製品)を指定してくる。「なぜ必要か」を聞くと、本当の理由と必要な水準を話してくれる。' },
        brief: ['社内の営業担当(約400名)が使う、営業支援アプリ(SFA)を新規に開発します。', '開発部のリーダーが、最新技術を使った構成を強く希望しています。', '「Kubernetes」「マルチリージョン」などの手段が先に決まっており、要件の根拠は整理されていません。'],
        mission: { title: '「手段」の裏にある理由を聞いて、本当に必要な要件に直す', items: [
            { label: '可用性の要求(99.999%・マルチリージョン)の理由を確認する', cards: ['why_ha'], pts: 9, ok: '営業担当が平日の日中に使うシステムで、半日止まっても業務は代替できると分かり、稼働率99.5%・復旧8時間・単一構成という適正な水準にできました。', ng: '99.999%・マルチリージョンの根拠を確認していません。理由を聞かないと、過剰なスペックのまま、コストと運用負荷が増えてしまいます。' },
            { label: '性能の要求(同時5,000人・100ms)の理由を確認する', cards: ['why_perf'], pts: 8, ok: '同時5,000人は「もしも」の話で、実際は同時50人程度と分かり、固定構成・応答2秒という適正な水準にできました。', ng: '同時5,000人・100msの根拠を確認していません。実際の利用者数と、将来の具体的な計画を聞きましょう。' },
            { label: '運用の要求(24時間365日・常駐)の理由を確認する', cards: ['why_ops'], pts: 4, ok: '平日の日中しか使わないため、夜間は翌営業日対応で十分と分かりました。', ng: '24時間365日・常駐対応の根拠を確認していません。夜間や休日の実際の利用を聞きましょう。' },
            { label: '基準(PCI DSS・FISC・ISMAP)の要求の理由を確認する', cards: ['why_sec'], pts: 4, ok: '取引先からの要求ではなく、事例を見ての希望だったと分かり、個人情報保護法と社内ポリシーに絞れました。', ng: 'PCI DSS・FISC・ISMAPの必要性を確認していません。これらは、構成・運用・認証の要件を大きく変える重い基準です。' }
        ] },
        insight: '「Kubernetesで」「マルチリージョンで」は要件ではなく手段です。「なぜ必要か」「止まったら何が困るか」を聞くと、本当に必要な水準(要件)が見えてきます。過剰なスペックは、コストと運用負荷を増やします。',
        intro: '営業支援アプリを新しく作るよ。構成はもう決めてあって、Kubernetesでマルチリージョン、稼働率は99.999%、Redisでキャッシュして、負荷に応じてオートスケール。最新のやり方で作りたいから、その前提で要件をまとめてほしい。',
        weights: { hours: 1, impact: 3, dr: 3, users: 2, speed: 2, data: 1, support: 2, log: 1, auth: 1, dataclass: 1, compliance: 3, migration: 1, env: 1, integration: 1 },
        truth: {
            service_hours: '平日拡張(8:00〜22:00)', planned_downtime: '月1回(夜間)',
            uptime: 99.5, rto: '8時間以内', rpo: '24時間前(日次バックアップ時点)',
            redundancy: '単一構成', dr: 'なし', backup: '日次', backup_retention: '30日', backup_location: '同一リージョン',
            users_registered: 400, dau: 250, concurrent: 50, peak_timing: ['始業・昼休み'], growth: '150%', scaling: '固定構成',
            response: 2000, response_basis: '平均', report_response: 30, report_async: '非同期バッチ化する',
            batch: '日次のみ', batch_deadline: '始業前(7:00)', data_growth: 5, data_years: 5,
            support_hours: '平日日中', offhours_response: '翌営業日対応', monitoring: ['死活監視', 'リソース監視'], alert_channel: ['メール', 'Slack・Teams'], alert_latency: '15分以内',
            log_types: ['アクセスログ', 'アプリエラーログ'], log_retention: '1年',
            auth: 'SSO(SAML/OIDC)', lockout: '5回失敗でロック', rbac: '2ロール(管理者・一般)',
            encryption: ['通信時(TLS)', 'DB保存時(TDE)'], child_data: '取り扱わない',
            compliance: ['個人情報保護法', '社内セキュリティポリシー'], vuln_scan: 'リリース前に1回', vuln_scan_by: '内製',
            migration_needed: 'なし(新規構築)',
            browsers: ['Chrome', 'Edge'], mobile: 'レスポンシブWeb',
            integration: 'あり', integ_method: 'REST API', integ_failure: 'エラー表示'
        },
        trapReply: 'もちろん！ その方針でいこう。(根拠の確認はされていません)',
        summaryReplies: { low: 'まだ全部は話せていない気がするな。技術の話ばかりしてたかも。', ok: 'うん、その整理でいいと思う。ありがとう。' },
        resp: {
            o_avail: { text: '可用性は妥協したくないね。Kubernetesでマルチリージョンにして、自動でフェイルオーバーさせれば、止まらないはずだよ。' },
            o_perf: { text: '性能は、Redisでキャッシュして、オートスケールを入れれば問題ないでしょ。' },
            o_ops: { text: '運用は、24時間監視で、障害は即時に通知。夜間も常駐で対応できる体制にしたいな。' },
            o_sec: { text: 'セキュリティは、金融機関並みの基準を満たしたいね。やるなら最高水準でしょ。' },
            o_mig: { text: '新規開発だから、移行は特にないよ。' },
            o_env: { text: 'ブラウザで動けばいいよ。Chromeが前提。他のシステムとも、APIで連携する。' },
            hours: { text: '世界中どこからでも使えるように、24時間365日で、計画停止もなしにしたいね。', reveals: { service_hours: '24時間365日', planned_downtime: 'なし' }, wish: ['service_hours', 'planned_downtime'], wishTag: '要確認(根拠なし)' },
            impact: { text: '稼働率は99.999%、復旧は15分以内、データも直前まで失わない構成にする。他社の事例がそうだったからね。', reveals: { uptime: 99.999, rto: '15分以内', rpo: '0(直前まで)' }, wish: ['uptime', 'rto', 'rpo'], wishTag: '要確認(根拠なし)' },
            dr: { text: 'リージョンを複数にして、ホットスタンバイ(Active-Active)で。バックアップは常時取って、遠隔地にも90日分置く。', reveals: { redundancy: 'マルチリージョン', dr: 'ホットスタンバイ(Active-Active)', backup: '継続的(ログ連続退避)', backup_retention: '90日', backup_location: '別リージョン(遠隔地)' }, wish: ['redundancy', 'dr', 'backup', 'backup_retention', 'backup_location'], wishTag: '要確認(根拠なし)' },
            users: { text: '利用者は営業担当の約400人で、1日の利用は250人くらい。ピークは朝一と昼休みだね。ただ、将来は全社に広げて、同時に5,000人でも耐えられるようにしたい。3倍以上に増えるつもりで、オートスケールで。', reveals: { users_registered: 400, dau: 250, peak_timing: ['始業・昼休み'], concurrent: 5000, growth: '300%以上', scaling: '自動スケールアウト' }, wish: ['concurrent', 'growth', 'scaling'], wishTag: '要確認(根拠なし)' },
            speed: { text: '応答は100ms以内を、99パーセンタイルで。集計も5秒以内に、同期で返したい。', reveals: { response: 100, response_basis: '99パーセンタイル', report_response: 5, report_async: '同期処理のまま' }, wish: ['response', 'response_basis', 'report_response', 'report_async'], wishTag: '要確認(根拠なし)' },
            data: { text: '夜間に日次のバッチがあって、朝7時までに終われば十分。データは年5GBくらいで、5年は残す。', revealTopics: ['data'] },
            support: { text: '24時間365日、常駐で即時対応。監視は全部入りで、メール・チャット・電話に即時に通知。', reveals: { support_hours: '24時間365日', offhours_response: '常駐・即時対応', monitoring: RP_MON5, alert_channel: ['メール', 'Slack・Teams', '電話・SMS'], alert_latency: '即時' }, wish: ['support_hours', 'offhours_response', 'monitoring', 'alert_channel', 'alert_latency'], wishTag: '要確認(根拠なし)' },
            log: { text: 'ログは、全種類を5年以上は残したいね。', reveals: { log_types: RP_LOG4, log_retention: '5年以上' }, wish: ['log_types', 'log_retention'], wishTag: '要確認(根拠なし)' },
            auth: { text: '認証は、会社のSSOに合わせる。ロックは5回失敗で。権限は、管理者と一般の2種類で十分だね。', revealTopics: ['auth'] },
            dataclass: { text: '取引先の担当者の氏名や連絡先、商談の情報を扱うよ。暗号化は、全部やっておきたいね(アプリ層もバックアップも)。未成年の情報はないよ。', reveals: { encryption: RP_ENC4, child_data: '取り扱わない' }, wish: ['encryption'], wishTag: '要確認(根拠なし)' },
            compliance: { text: '個人情報保護法に加えて、PCI DSSとFISCとISMAPも満たしたいね。脆弱性診断は、リリース前と年1回、外部の会社に頼む。', reveals: { compliance: ['個人情報保護法', 'PCI DSS v4.0.1', 'FISC安全対策基準(第14版)', 'ISMAP'], vuln_scan: 'リリース前+年1回', vuln_scan_by: '外部ベンダー' }, wish: ['compliance', 'vuln_scan', 'vuln_scan_by'], wishTag: '要確認(根拠なし)' },
            migration: { text: '新規開発だから、移行はないよ。', revealTopics: ['migration'] },
            env: { text: 'ChromeとEdgeのパソコンで使う。スマホは、レスポンシブで見られれば十分だね。', revealTopics: ['env'] },
            integration: { text: '他のシステムとは、REST APIで連携する。相手が落ちていたら、エラーを表示して、ユーザーに再操作してもらえばいいよ。', revealTopics: ['integration'] },
            budget: { text: '予算は、インフラ費用で月額20万円くらいを想定してるよ。今どきのクラウドなら、最新の構成でも、そのくらいで組めるでしょ？', meta: { budgetMonthly: 200000 }, note: '予算の想定: インフラ費用 月額20万円程度' },
            why_ha: { text: 'うーん…言われてみると、使うのは営業担当で、平日の日中が中心だね。夜や休日に使う人はほとんどいない。止まっても、半日くらいは電話や紙で対応できるし、データは前日のバックアップがあれば十分だな。他社の事例を真似ただけで、根拠はなかったよ。', revealTopics: ['hours', 'impact', 'dr'], note: '本当の要件: 平日の日中が中心。半日の停止なら業務は代替できる(99.5%・復旧8時間・データは前日まで)' },
            why_perf: { text: '同時5,000人は、全社に広げるかもしれないという「もしも」の話で、決まった計画はないんだ。実際は、約250人が使って、同時でも50人くらい。画面は2秒以内で困らないし、台数は固定で十分だね。3倍に増えるという計画もなくて、増えても5割くらいだよ。', revealTopics: ['users', 'speed'], note: '本当の要件: 同時50人程度 / 応答2秒 / 固定構成 / 増えても5割' },
            why_ops: { text: '実際に使うのは平日の日中だけだから、夜間の障害は翌営業日の対応で十分だね。通知は、メールとチャットで15分以内なら問題ない。ログも、1年あれば足りるよ。', revealTopics: ['support', 'log'], note: '本当の要件: 平日の日中対応 / 夜間は翌営業日 / ログは1年' },
            why_sec: { text: '取引先から求められているわけじゃなくて、金融機関の事例を見て、最高水準がいいかなと思っただけなんだ。扱うのは、営業先の担当者名や連絡先だから、個人情報保護法と社内ポリシーを守れば十分だね。診断はリリース前に1回、社内でやるよ。暗号化は、通信とデータベースでいい。', revealTopics: ['dataclass', 'compliance'], note: '本当の要件: 個人情報保護法と社内ポリシー / 診断はリリース前に1回(内製)' }
        },
        extraCards: [
            { id: 'why_ha', cat: '可用性', kind: 'check', requires: ['impact'], lockHint: '先に、稼働率や復旧時間の要望を聞きましょう', text: '稼働率99.999%やマルチリージョンが必要な理由を教えてください。止まったとき、具体的に何が困りますか？' },
            { id: 'why_perf', cat: '性能・拡張性', kind: 'check', requires: ['users', 'speed'], lockHint: '先に、利用者数と応答速度の要望を聞きましょう', text: '同時5,000人や100ms以内が必要な理由を教えてください。今の利用実態と、将来の具体的な計画はありますか？' },
            { id: 'why_ops', cat: '運用・保守性', kind: 'check', requires: ['support'], lockHint: '先に、障害時の対応時間帯の要望を聞きましょう', text: '24時間365日・常駐対応が必要な理由を教えてください。夜間や休日に、実際に誰がどう使いますか？' },
            { id: 'why_sec', cat: 'セキュリティ', kind: 'check', requires: ['compliance'], lockHint: '先に、守る法令・基準の要望を聞きましょう', text: 'PCI DSS・FISC・ISMAPを満たす必要がある理由を教えてください。扱う情報や、取引先からの要求はありますか？' }
        ]
    }
,

    // ============================================================
    // シナリオ7: 多忙な役員型 ―― 時間がなく、技術的な詳細は「担当者に聞いてくれ」
    // ============================================================
    {
        id: 's7', no: 7, title: '経営ダッシュボード(データ分析基盤)の構築', tag: '多忙な役員型', difficulty: 3, turnLimit: 12, budgetMonthly: null,
        persona: { name: '小林 剛', role: '常務取締役(経営企画担当)', icon: '👔', trait: '時間がなく、結論だけを短く話す。技術的なことは担当者(情報システム部の山田)に任せていて、「山田に聞いてくれ」と答える。' },
        brief: ['全社の売上・在庫・利益を見られる、経営ダッシュボード(データ分析基盤)を構築します。', '依頼者は常務取締役です。ヒアリングに使える時間は短く、質問できる回数は12回に限られます。', '技術的な詳細は、情報システム部(担当: 山田さん)が把握しています。'],
        mission: { title: '限られた時間で、経営判断に関わる点を押さえ、詳細は担当者に確認する', items: [
            { label: '経営会議への影響(止まった時の困りごと)と、許容できる停止時間を確認する', cards: ['impact'], pts: 6, ok: '「経営会議の前に見られないのが一番困る」という懸念から、4時間以内の復旧と、前日のデータまでの許容を確認できました。', ng: '止まった時の影響と許容時間を、役員に確認していません。経営判断に直結する要件は、決裁者に直接聞きましょう。' },
            { label: '守るべき基準(社内ポリシー・ISMS)を役員に確認する', cards: ['compliance'], pts: 7, ok: '経営情報の取り扱いに関する基準(社内ポリシーとISMSの範囲)を確認できました。', ng: '適用する基準を、役員に確認していません。基準は、経営の方針として決裁者が持っている情報です。' },
            { label: '技術的な詳細は、担当者(情報システム部 山田さん)に確認する段取りをつける', cards: ['refer_it'], pts: 12, ok: '役員の限られた時間を使わずに、担当の山田さんから、バックアップ・運用・ログ・移行・端末・連携の詳細をまとめて確認できました。', ng: '技術的な詳細(バックアップ、運用、移行、連携など)を、担当者に確認していません。役員に聞いても「山田に聞いてくれ」と返ってくるだけで、質問の回数を使い切ってしまいます。' }
        ] },
        insight: '役員のように時間が限られた相手には、経営判断に直結する点(影響・機密性・基準)に絞って聞き、技術的な詳細は担当者に確認する段取りをつけます。「誰に、何を聞くべきか」を見極めることも、ヒアリングの重要なスキルです。',
        intro: '時間がないから、手短に頼む。経営会議で使うダッシュボードを新しく作りたい。技術的な細かいことは、情報システム部の山田に任せている。山田にも確認してくれて構わん。',
        weights: { hours: 2, impact: 3, dr: 2, users: 2, speed: 2, data: 1, support: 1, log: 1, auth: 3, dataclass: 2, compliance: 3, migration: 1, env: 1, integration: 1 },
        truth: {
            service_hours: '平日拡張(8:00〜22:00)', planned_downtime: '月1回(夜間)',
            uptime: 99.5, rto: '4時間以内', rpo: '24時間前(日次バックアップ時点)',
            redundancy: 'マルチAZ', dr: 'なし', backup: '日次', backup_retention: '30日', backup_location: '別リージョン(遠隔地)',
            users_registered: 150, dau: 80, concurrent: 30, peak_timing: ['月末・締日'], growth: '150%', scaling: '固定構成',
            response: 3000, response_basis: '95パーセンタイル', report_response: 60, report_async: '非同期バッチ化する',
            batch: '日次のみ', batch_deadline: '始業前(7:00)', data_growth: 200, data_years: 7,
            support_hours: '平日日中', offhours_response: '翌営業日対応', monitoring: ['死活監視', 'リソース監視'], alert_channel: ['メール'], alert_latency: '15分以内',
            log_types: ['アクセスログ', '操作監査ログ'], log_retention: '3年',
            auth: 'SSO+MFA', mfa_method: 'パスキー・FIDOセキュリティキー', lockout: '3回失敗でロック', rbac: '細粒度(画面・API単位)',
            encryption: ['通信時(TLS)', 'DB保存時(TDE)', 'バックアップの暗号化'], child_data: '取り扱わない',
            compliance: ['社内セキュリティポリシー', 'ISO27001:2022(ISMS)'], vuln_scan: 'リリース前+年1回', vuln_scan_by: '外部ベンダー',
            migration_needed: 'あり', migration_scope: 'マスタ+直近3年', cutover: '並行稼働', cutover_downtime: 4, rehearsal: 2,
            browsers: ['Chrome', 'Edge', 'Safari'], mobile: 'レスポンシブWeb',
            integration: 'あり', integ_method: 'SFTP・ファイル連携', integ_failure: 'キュー蓄積後に自動再送'
        },
        trapReply: 'ああ、それでいい。手短に頼む。(要点を確認しないまま進んでいます)',
        summaryReplies: { low: 'もう終わりか？ まだ詰めるべきことが、あるんじゃないか。', ok: 'うん、その整理で進めてくれ。山田にも共有しておく。' },
        resp: {
            o_avail: { text: '会議の前に見られないのが、一番困る。それ以外は任せる。' },
            o_perf: { text: '遅いのは嫌だ。細かい数字は任せる。' },
            o_ops: { text: '運用は、山田に任せている。' },
            o_sec: { text: '経営の数字が漏れたら大変だ。厳しくやってくれ。' },
            o_mig: { text: '今のBIツールの代わりだ。詳しくは山田に聞いてくれ。' },
            o_env: { text: '役員はタブレットで見る。あとは山田に。' },
            hours: { text: '平日の朝から夜まで見られればいい。メンテナンスは、月に1回、夜なら構わん。', revealTopics: ['hours'] },
            impact: { text: '月次の経営会議の前に見られないのが、一番困る。止まっても、4時間以内に戻せ。データは、前日分までで構わん。', revealTopics: ['impact'] },
            dr: { text: '災害対策やバックアップは、山田に任せている。山田に聞いてくれ。' },
            users: { text: '使うのは、役員と部門長の150人くらいだ。普段は80人、会議の前に同時30人ってところだな。人数は5割増えるかもしれん。台数は決め打ちでいい。', revealTopics: ['users'] },
            speed: { text: '画面は3秒以内。ほぼ全員の操作でな。集計は1分かかっても、後から送ってくれればいい。', revealTopics: ['speed'] },
            data: { text: 'バッチやデータ量は、私は分からん。山田に聞いてくれ。' },
            support: { text: '運用の細かいことは、山田に任せている。' },
            log: { text: 'ログの話は、山田だ。' },
            auth: { text: '役員の数字だ。パスワードだけは許さん。SSOに多要素認証、パスキーでやれ。3回間違えたらロック。見られる範囲は、役職ごとに細かく分けてくれ。', revealTopics: ['auth'] },
            dataclass: { text: '経営の数字は、全部機密だ。通信もデータベースもバックアップも、暗号化しろ。個人情報はないから、子どもの情報も無関係だ。', revealTopics: ['dataclass'] },
            compliance: { text: '社内のセキュリティポリシーと、うちが持っているISMSの認証の範囲で運用しろ。診断は、公開前と年1回、外部に頼め。', revealTopics: ['compliance'] },
            migration: { text: '移行？ それは山田が把握している。' },
            env: { text: '端末の細かい話は、山田に聞いてくれ。' },
            integration: { text: '他のシステムとの連携は、山田の担当だ。' },
            budget: { text: '予算は承認済みだ。納期は、半年後の月次会議までに頼む。', note: '予算: 承認済み / 納期: 半年後の月次会議まで' },
            refer_it: { text: '(情報システム部の山田さんに確認しました)山田です。災害対策はマルチAZで、バックアップは日次で30日分、別のリージョンにも保管します。夜間のバッチは朝7時までに終わらせ、データは年200GBずつ増えて、7年保存します。運用は平日の日中で、夜間は翌営業日の対応です。監視は死活とリソースで、通知はメールで15分以内。ログは、アクセスと操作を3年保存します。今のBIツールのデータは直近3年分を移して、新旧並行で切り替えます(停止は4時間まで、リハーサルは2回)。端末はChrome・Edge・Safariで、役員はタブレット(レスポンシブ)です。基幹システムとは、毎晩ファイルで連携して、失敗したら自動で再送します。', revealTopics: ['dr', 'data', 'support', 'log', 'migration', 'env', 'integration'], note: '技術的な詳細は、情報システム部の山田さんに確認済み' }
        },
        extraCards: [
            { id: 'refer_it', cat: 'その他', kind: 'check', text: '技術的な詳細(バックアップ・運用・ログ・移行・端末・連携など)は、担当の情報システム部 山田さんに確認させてください' }
        ]
    },

    // ============================================================
    // シナリオ8: お任せ型 ―― 「専門的なことは、お任せします」
    // ============================================================
    {
        id: 's8', no: 8, title: '学習塾チェーンの生徒管理・保護者連絡システム', tag: 'お任せ型', difficulty: 2, turnLimit: 18, budgetMonthly: 150000,
        persona: { name: '高木 良子', role: '学習塾チェーン運営会社 社長', icon: '👩‍🏫', trait: 'ITは分からず、「お任せします」「おすすめでお願いします」と答えがち。自分の事業のことは詳しく話せる。メリット・デメリットとコストを添えた案を示すと、納得して決めてくれる。' },
        brief: ['地域密着の学習塾チェーン(15教室・生徒約2,000名)が、生徒管理と保護者連絡のシステムを新規に導入します。', '社内にITの担当者はおらず、技術的なことは外部のベンダーに任せる方針です。', '小・中学生の情報を扱います。'],
        mission: { title: '「お任せ」の項目に、事業の事実とコストを踏まえた案を提案して合意する', items: [
            { label: '可用性: 利用状況と予算に合った案を提案する', cards: ['ha_b'], pts: 8, ok: '「稼働率99.5%・単一構成・遠隔地バックアップ」の案で合意できました。夜も使われる点と、予算(月額15万円)の両方に合っています。', ng: '可用性の案で合意できていません。「お任せ」には、利用状況と予算を踏まえた案を、コストの目安と一緒に提案しましょう。' },
            { label: '性能: 利用者数に合った案を提案する', cards: ['perf_b'], pts: 5, ok: '「応答2秒以内・集計は後から受け取る」の案で合意できました。利用規模に合った、過剰でも不足でもない水準です。', ng: '性能の案で合意できていません。速さの水準は、利用者数や予算を踏まえて、複数の案から選んでもらいましょう。' },
            { label: 'セキュリティ: 子どもの情報と、保護者の使いやすさに合った認証を提案する', cards: ['sec_b'], pts: 7, ok: '「ID・パスワード+メール/SMSコード」の案で合意できました。子どもの情報を守りつつ、保護者にも使いやすい水準です。', ng: '認証の案で合意できていません。弱すぎても、保護者に難しすぎてもいけません。扱う情報と利用者に合わせて提案しましょう。' },
            { label: '運用: 社内にIT担当がいない前提で、対応体制を提案する', cards: ['ops_b'], pts: 5, ok: '「保守会社が日中対応、夜間・休日はオンコール」の案で合意できました。IT担当がいなくても、夜間の障害に気づける体制です。', ng: '運用体制の案で合意できていません。社内にIT担当がいない前提で、夜間の障害にどう気づき対応するかを提案しましょう。' }
        ] },
        insight: '「お任せします」は、決定を丸投げされたのではなく、判断材料が足りないというサインです。事業の事実(利用者数、扱う情報、予算)を聞いたうえで、複数の案をコストと一緒に示し、おすすめとその理由を伝えると、納得して決めてもらえます。',
        intro: 'うちの塾で、生徒の管理と、保護者への連絡を、システムでやりたいんです。ITは全然分からなくて…。専門的なことは、お任せします。おすすめの形で作ってください。',
        weights: { hours: 2, impact: 3, dr: 3, users: 2, speed: 2, data: 1, support: 2, log: 1, auth: 3, dataclass: 2, compliance: 2, migration: 2, env: 1, integration: 2 },
        truth: {
            service_hours: '24時間365日', planned_downtime: '月1回(夜間)',
            uptime: 99.5, rto: '8時間以内', rpo: '24時間前(日次バックアップ時点)',
            redundancy: '単一構成', dr: 'なし', backup: '日次', backup_retention: '30日', backup_location: '別リージョン(遠隔地)',
            users_registered: 3000, dau: 800, concurrent: 150, peak_timing: ['季節要因'], growth: '150%', scaling: '手動スケール',
            response: 2000, response_basis: '95パーセンタイル', report_response: 30, report_async: '非同期バッチ化する',
            batch: '日次のみ', batch_deadline: '当日中', data_growth: 10, data_years: 5,
            support_hours: '平日日中+緊急時24時間受付', offhours_response: 'オンコール(通知のみ)', monitoring: ['死活監視', '外形監視(URL)'], alert_channel: ['メール', 'Slack・Teams'], alert_latency: '15分以内',
            log_types: ['アクセスログ', 'アプリエラーログ', '操作監査ログ'], log_retention: '1年',
            auth: 'ID/Password+MFA', mfa_method: 'SMS・メールのワンタイムパスワード', lockout: '5回失敗でロック', rbac: '3ロール以上',
            encryption: ['通信時(TLS)', 'DB保存時(TDE)', 'バックアップの暗号化'], child_data: '取り扱う(法定代理人の関与を設計に含める)',
            compliance: ['個人情報保護法', '社内セキュリティポリシー'], vuln_scan: 'リリース前に1回', vuln_scan_by: '外部ベンダー',
            migration_needed: 'あり', migration_scope: 'マスタのみ', cutover: '一括切り替え', cutover_downtime: 8, rehearsal: 1,
            browsers: ['Chrome', 'Safari'], mobile: 'レスポンシブWeb',
            integration: 'あり', integ_method: 'REST API', integ_failure: 'エラー表示'
        },
        trapReply: 'ええ、お任せします。それでお願いします。(判断材料がなく、よく分からないまま答えています)',
        summaryReplies: { low: 'もう少し、決めなきゃいけないことがありそうだけど、大丈夫かしら…。', ok: 'ええ、その内容でお願いします。ありがとうございます。' },
        resp: {
            o_avail: { text: 'どのくらい止まっちゃいけないとか、よく分からなくて…。お任せします。ただ、保護者への連絡が止まるのは困るわね。' },
            o_perf: { text: '速さとかも、おすすめでお願いします。' },
            o_ops: { text: '運用のことは、そちらにお任せします。' },
            o_sec: { text: '子どもたちの情報を扱うので、心配はありますけど…どこまでやればいいのか分からなくて、お任せします。' },
            o_mig: { text: '今は名簿をExcelで管理しているので、それを使えるようにしてほしいです。' },
            o_env: { text: '保護者はほとんどスマホです。あと、決済代行の会社と、メール配信のサービスとつなぐ予定です。' },
            hours: { text: '保護者の方は夜に連絡を見ることが多いので、夜でも見られるようにしたいです。いつでも使えるのが理想だけど、月に1回、夜にメンテナンスで止まるくらいなら大丈夫です。', revealTopics: ['hours'] },
            impact: { text: 'どのくらい止まっていいか…と言われても、分かりません。おすすめでお願いします。' },
            dr: { text: '災害の時のこととか、バックアップとか…お任せします。おすすめでお願いします。' },
            users: { text: '生徒と保護者をあわせて、3,000人くらいです。普段は1日800人くらいが使って、同時には150人くらいかしら。入塾や受験の時期は、特に増えます。これから5割くらい増える予定です。台数の増減は、必要になったらお願いします。', revealTopics: ['users'] },
            speed: { text: '速さの目安と言われても…。遅くなければ、おすすめの形でいいです。' },
            data: { text: '集計とか、データの保管期間とかは、よく分からないので、お任せします。' },
            support: { text: '夜中に何かあったときの対応とかも、お任せします。おすすめでお願いします。' },
            log: { text: 'ログ…ですか？ お任せします。' },
            auth: { text: 'ログインの仕組みは、おすすめでお願いします。保護者の方が使いにくくならなければ…。' },
            dataclass: { text: '生徒さんの氏名、学校、成績、保護者の連絡先を扱います。小・中学生の情報なので、保護者の同意をちゃんと取る流れにしたいです。通信もデータベースもバックアップも、暗号化をお願いします。', revealTopics: ['dataclass'] },
            compliance: { text: '個人情報保護法は、ちゃんと守りたいです。あとは、社内のルールくらいかしら。脆弱性診断は、公開前に1回、外の会社に頼むつもりです。', revealTopics: ['compliance'] },
            migration: { text: '今のExcelの名簿(生徒と保護者の情報)を移したいです。過去の成績データはいらないので、名簿だけ。切り替えは一気にやって、8時間くらい止まるのは大丈夫です。リハーサルは、1回やってもらえれば。', revealTopics: ['migration'] },
            env: { text: '保護者はスマホ、教室のスタッフはパソコンのChromeとSafariです。専用アプリは作らなくて、ブラウザで見られればいいです。', revealTopics: ['env'] },
            integration: { text: '決済代行の会社と、メール配信のサービスと連携します。ネットを使った仕組みでやり取りするそうです。つながらなかった時は、エラーが出て、あとでやり直す形で大丈夫です。', revealTopics: ['integration'] },
            budget: { text: 'インフラの運用費は、月に15万円までと考えています。安心感は欲しいけど、無駄なお金は使いたくないわ。', meta: { budgetMonthly: 150000 }, note: '予算上限: インフラ運用費 月額15万円 / 方針: 安心感は欲しいが、無駄は避けたい' },
            ha_a: { text: '止まりやすいということかしら？ 夜に保護者の方がつながらないのは、困るわ…。もう少し安心できる案はないかしら。' },
            ha_b: { text: 'それなら安心できそうだし、予算にも収まりそうね。その案でお願いします。', revealTopics: ['impact', 'dr'], note: '合意: 稼働率99.5%・単一構成・日次バックアップを遠隔地にも保管' },
            ha_c: { text: 'うちの規模には、大げさじゃないかしら。予算の15万円も、大きく超えそうだわ。' },
            perf_a: { text: '5秒もかかると、保護者の方から苦情が来そうね…。もう少し速くならないかしら。' },
            perf_b: { text: '2秒くらいなら十分だわ。集計は、後で届く形で大丈夫よ。それでお願いします。', revealTopics: ['speed', 'data'], note: '合意: 応答2秒以内(95%) / 集計は後から受け取る' },
            perf_c: { text: 'そこまで速くなくていいわ。そのぶん、お金がかかるのよね？' },
            sec_a: { text: 'ID・パスワードだけだと、子どもの情報があるから不安だわ。もう少ししっかりした案がいいわね。' },
            sec_b: { text: '保護者の方も使いやすそうだし、それでお願いします。', revealTopics: ['auth'], note: '合意: ID・パスワード+メール/SMSコード、5回失敗でロック、権限は3種類' },
            sec_c: { text: 'パスキーとか、保護者の方には難しすぎるんじゃないかしら。もっと簡単にして。' },
            ops_a: { text: '夜に止まっても、次の日まで放っておかれるの？ それは困るわ。' },
            ops_b: { text: 'それなら、夜に何かあっても気づいてもらえるのね。お願いします。', revealTopics: ['support', 'log'], note: '合意: 日中は保守会社が対応 / 夜間・休日はオンコール / ログは1年' },
            ops_c: { text: '24時間常駐は、お金がかかりすぎるわ。うちには必要ないんじゃないかしら。' }
        },
        extraCards: [
            { id: 'ha_a', cat: '可用性', kind: 'prop', requires: ['hours', 'budget'], lockHint: '先に、サービスを使う時間帯と、予算を確認しましょう', text: '【提案A】稼働率99.0%・単一構成・バックアップは日次(同じ場所に保管)にする案です。月額8〜15万円が目安です' },
            { id: 'ha_b', cat: '可用性', kind: 'prop', requires: ['hours', 'budget'], lockHint: '先に、サービスを使う時間帯と、予算を確認しましょう', text: '【提案B】稼働率99.5%・単一構成・バックアップは日次で、別の地域(遠隔地)にも保管する案です。月額8〜15万円が目安です' },
            { id: 'ha_c', cat: '可用性', kind: 'prop', requires: ['hours', 'budget'], lockHint: '先に、サービスを使う時間帯と、予算を確認しましょう', text: '【提案C】稼働率99.99%・マルチAZ・災害対策(DR)もある案です。月額50〜120万円が目安です' },
            { id: 'perf_a', cat: '性能・拡張性', kind: 'prop', requires: ['users'], lockHint: '先に、利用者数を確認しましょう', text: '【提案A】画面の応答は5秒以内、集計は後からメールで送る案です' },
            { id: 'perf_b', cat: '性能・拡張性', kind: 'prop', requires: ['users'], lockHint: '先に、利用者数を確認しましょう', text: '【提案B】画面の応答は2秒以内(ほとんどの操作で)、集計は後から受け取る形にする案です' },
            { id: 'perf_c', cat: '性能・拡張性', kind: 'prop', requires: ['users'], lockHint: '先に、利用者数を確認しましょう', text: '【提案C】画面の応答は0.2秒以内、負荷に応じて自動で台数を増減する案です' },
            { id: 'sec_a', cat: 'セキュリティ', kind: 'prop', requires: ['dataclass'], lockHint: '先に、扱う情報の種類を確認しましょう', text: '【提案A】ID・パスワードだけでログインする案です' },
            { id: 'sec_b', cat: 'セキュリティ', kind: 'prop', requires: ['dataclass'], lockHint: '先に、扱う情報の種類を確認しましょう', text: '【提案B】ID・パスワードに加えて、メールやSMSで届くコードで確認し、5回失敗でロック、権限は3種類(本部・教室長・講師)に分ける案です' },
            { id: 'sec_c', cat: 'セキュリティ', kind: 'prop', requires: ['dataclass'], lockHint: '先に、扱う情報の種類を確認しましょう', text: '【提案C】全員にパスキーを必須とし、画面ごとに権限を細かく分ける案です' },
            { id: 'ops_a', cat: '運用・保守性', kind: 'prop', requires: ['users', 'budget'], lockHint: '先に、利用者数と予算を確認しましょう', text: '【提案A】運用は平日の日中のみで、夜間・休日は翌営業日に対応する案です(ログは90日保存)' },
            { id: 'ops_b', cat: '運用・保守性', kind: 'prop', requires: ['users', 'budget'], lockHint: '先に、利用者数と予算を確認しましょう', text: '【提案B】平日日中は保守会社が対応し、夜間・休日はオンコール(通知を受けて対応開始)、監視は死活と外形、ログは1年保存する案です' },
            { id: 'ops_c', cat: '運用・保守性', kind: 'prop', requires: ['users', 'budget'], lockHint: '先に、利用者数と予算を確認しましょう', text: '【提案C】24時間365日常駐で対応し、監視は全部入り、ログは5年以上保存する案です' }
        ]
    }

];
