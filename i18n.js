/* Interface and narration localization. Chinese remains the canonical scene text. */
(() => {
  'use strict';
  const locales = ['zh-CN','en-US','ja-JP','ko-KR'];
  const strings = [
    ['雾津公园 · 异境观光线','Wujin Park · Otherworld Tour','霧津公園 · 異界観光線','우진공원 · 이계 관광 노선'],
    ['雨幕中的雾津公园末班观光车。在旧车厢内自由走动，穿过九处异景，从南门离园。','The last tour bus through rainy Wujin Park. Walk around the old coach, pass nine strange sights, and leave through the south gate.','雨の霧津公園を走る最終観光バス。古い車内を自由に歩き、九つの異景を巡って南門から出ます。','비 내리는 우진공원의 마지막 관광 버스. 낡은 차 안을 자유롭게 걸으며 아홉 기이한 풍경을 지나 남문으로 나갑니다.'],
    ['雾津公园巴士游览','Wujin Park bus tour','霧津公園バスツアー','우진공원 버스 투어'],
    ['第一人称大巴车厢，可以拖动环顾和使用方向控制','First-person coach interior. Drag to look around and use direction controls.','一人称視点の車内。ドラッグや方向キーで見回せます。','1인칭 버스 내부. 드래그하거나 방향키로 둘러볼 수 있습니다.'],
    ['雾津观光','Wujin Tours','霧津観光','우진 관광'],
    ['切换车内广播与环境声','Toggle announcements and ambient sound','車内放送と環境音の切り替え','차내 방송 및 환경음 전환'],
    ['声音已开','Sound on','音声オン','소리 켜짐'],
    ['已静音','Muted','ミュート','음소거'],
    ['切换全屏','Toggle fullscreen','全画面切り替え','전체 화면 전환'],
    ['上车大厅','Boarding area','乗車ロビー','탑승 로비'],
    ['园区巴士','Park bus','園内バス','공원 버스'],
    ['异境观光线','Otherworld Tour','異界観光線','이계 관광 노선'],
    ['坐上雾津公园的末班车，','Board the last bus through Wujin Park.','霧津公園の最終バスに乗り、','우진공원의 마지막 버스에 올라,'],
    ['穿过雨幕中的九处异景，从南门离园。','Pass nine strange sights in the rain and leave through the south gate.','雨に煙る九つの異景を巡り、南門から園を出ます。','빗속의 아홉 기이한 풍경을 지나 남문으로 나갑니다.'],
    ['上车出发','Board the bus','乗車する','버스 탑승'],
    ['路线手册','Route guide','路線ガイド','노선 안내'],
    ['车窗影像','Window view','車窓の風景','차창 풍경'],
    ['查看十站车窗影像','View all ten stops','全10駅の車窓風景を見る','열 곳의 정류장 풍경 보기'],
    ['沿线站点','Tour stops','沿線の停留所','노선 정류장'],
    ['沿线站点分页','Tour stop pages','停留所ページ','정류장 페이지'],
    ['第一至第五站','Stops 1–5','第1〜5停留所','1~5번 정류장'],
    ['第六至第十站','Stops 6–10','第6〜10停留所','6~10번 정류장'],
    ['十站全程','Ten-stop route','全10停留所','전체 10개 정류장'],
    ['游览操作','Tour controls','ツアー操作','투어 조작'],
    ['切换取景界面（V）','Toggle viewfinder (V)','ファインダー切り替え（V）','뷰파인더 전환 (V)'],
    ['切换精简取景界面（V）','Toggle minimal viewfinder (V)','簡易ファインダー切り替え（V）','간소화된 뷰파인더 전환 (V)'],
    ['正在行驶','En route','走行中','운행 중'],
    ['车内广播','Announcement','車内放送','차내 방송'],
    ['拖动摇杆移动','Drag the joystick to move','ジョイスティックで移動','조이스틱을 드래그하여 이동'],
    ['路线进度','Route progress','路線の進捗','노선 진행 상황'],
    ['暂停或继续行车（空格）','Pause or resume the bus (Space)','停車・走行再開（Space）','운행 일시 정지/재개 (Space)'],
    ['暂停行车','Pause bus','走行を一時停止','운행 정지'],
    ['继续行车','Resume bus','走行を再開','운행 재개'],
    ['沿过道前往观景位并看向景点（F）','Walk to the viewing spot and face the sight (F)','通路を歩いて観覧位置へ移動（F）','통로를 따라 관람 위치로 이동 (F)'],
    ['跟随导览','Follow guide','ガイドに従う','가이드 따라가기'],
    ['路线手册（M）','Route guide (M)','路線ガイド（M）','노선 안내 (M)'],
    ['操作说明（H）','Controls (H)','操作説明（H）','조작 안내 (H)'],
    ['操作说明','Controls','操作説明','조작 안내'],
    ['终点到站','Final stop','終点到着','종점 도착'],
    ['南门到了。','We have reached the south gate.','南門に着きました。','남문에 도착했습니다.'],
    ['这班车已驶出雾津公园。感谢一路同行。','This bus has left Wujin Park. Thank you for riding with us.','バスは霧津公園を出ました。ご乗車ありがとうございました。','버스가 우진공원을 벗어났습니다. 함께해 주셔서 감사합니다.'],
    ['重新游览','Ride again','もう一度巡る','다시 둘러보기'],
    ['沿途影像','Tour photos','沿線の写真','노선 사진'],
    ['关闭手册','Close route guide','ガイドを閉じる','노선 안내 닫기'],
    ['观光专线','Scenic route','観光専用路線','관광 전용 노선'],
    ['按实际线路绘制的十站路线图','Map of the actual ten-stop route','実際の全10停留所の路線図','실제 10개 정류장 노선도'],
    ['看完整照片','View full photo','写真全体を見る','전체 사진 보기'],
    ['从本站上车','Board here','ここから乗車','이 정류장에서 탑승'],
    ['关闭完整照片','Close full photo','写真を閉じる','전체 사진 닫기'],
    ['车内操作','Onboard controls','車内操作','차내 조작'],
    ['关闭操作说明','Close controls','操作説明を閉じる','조작 안내 닫기'],
    ['大巴会自动开完全程，在每个景点停车留观。跟随导览时，视角会沿过道移到下一处观景位。随时走动或转头，就能接手控制。','The bus drives the entire route automatically and stops at each sight. Following the guide moves you down the aisle to the next viewing spot. Walk or turn at any time to take control.','バスは全行程を自動で走り、各名所で停車します。ガイドに従うと、通路を通って次の観覧位置へ移動します。いつでも歩いたり振り向いたりして操作を引き継げます。','버스는 자동으로 전 구간을 운행하며 각 명소에 정차합니다. 가이드를 따르면 통로를 따라 다음 관람 위치로 이동합니다. 언제든 걷거나 고개를 돌리면 직접 조작할 수 있습니다.'],
    ['朝视线方向自由走动','Walk freely in the direction you face','視線の方向に自由に歩く','바라보는 방향으로 자유롭게 이동'],
    ['鼠标拖动 / 方向键','Mouse drag / Arrow keys','マウスドラッグ / 方向キー','마우스 드래그 / 방향키'],
    ['环顾车内和窗外','Look around the coach and outside','車内や車窓の外を見回す','버스 내부와 창밖 둘러보기'],
    ['轻点画面','Tap or click the view','画面をタップ','화면 터치'],
    ['让镜头对准所点的人物或窗外景物，片刻后恢复自动对焦','Focus on the selected person or sight; autofocus returns after a moment','選んだ人物や車窓の風景にピントを合わせ、少しすると自動フォーカスに戻る','선택한 인물이나 창밖 풍경에 초점을 맞추고 잠시 후 자동 초점으로 복귀'],
    ['手机或平板','Phone or tablet','スマートフォン・タブレット','휴대전화 또는 태블릿'],
    ['左下摇杆移动，拖动画面转头','Move with the lower-left joystick; drag the view to turn','左下のジョイスティックで移動し、画面をドラッグして振り向く','왼쪽 아래 조이스틱으로 이동하고 화면을 드래그하여 회전'],
    ['沿过道回到观景位，重新跟随导览','Return to the viewing spot and follow the guide','通路を通って観覧位置に戻り、ガイドを再開','통로를 따라 관람 위치로 돌아가 가이드 재개'],
    ['空格','Space','スペース','스페이스'],
    ['暂停行车，车内仍可走动','Pause the bus while still walking inside','走行を一時停止。車内の移動は可能','버스를 정차해도 차 안에서는 이동 가능'],
    ['打开路线图和沿途原幅照片','Open the route map and full tour photos','路線図と沿線の原寸写真を開く','노선도와 원본 사진 열기'],
    ['请启用 JavaScript 以登车游览。','Enable JavaScript to board the tour bus.','乗車するにはJavaScriptを有効にしてください。','탑승하려면 JavaScript를 활성화해 주세요.'],
    ['前挡风窗','Front windshield','前方の窓','앞 유리창'],
    ['右侧车窗','Right window','右側の窓','오른쪽 창문'],
    ['左侧车窗','Left window','左側の窓','왼쪽 창문'],
    ['浏览器未提供音频播放功能。','This browser does not support audio playback.','このブラウザーは音声再生に対応していません。','이 브라우저는 오디오 재생을 지원하지 않습니다.'],
    ['音频未能载入，请重新上车。','Audio failed to load. Please board again.','音声を読み込めませんでした。もう一度乗車してください。','오디오를 불러오지 못했습니다. 다시 탑승해 주세요.'],
    ['车厢或景点资源尚未就绪。','The coach or scene assets are not ready.','車両または名所のデータがまだ準備できていません。','버스 또는 명소 리소스가 아직 준비되지 않았습니다.'],
    ['当前浏览器无法启动 3D 画面。请用启用图形加速的 Edge 或 Chrome 打开，还可以先看路线手册。','This browser cannot start the 3D scene. Open in Edge or Chrome with graphics acceleration enabled, or browse the route guide.','3D画面を起動できません。グラフィックアクセラレーションを有効にしたEdgeまたはChromeで開くか、路線ガイドをご覧ください。','3D 화면을 시작할 수 없습니다. 그래픽 가속을 활성화한 Edge 또는 Chrome으로 열거나 노선 안내를 확인하세요.'],
    ['实时三维车窗','Live 3D window view','リアルタイム3D車窓','실시간 3D 차창'],
    ['部分景点资源未载入，请刷新后重新上车。','Some scene assets failed to load. Refresh and board again.','一部の名所を読み込めませんでした。更新してから再乗車してください。','일부 명소를 불러오지 못했습니다. 새로고침 후 다시 탑승하세요.'],
    ['图形设备已断开，请刷新页面。','The graphics device was disconnected. Refresh the page.','グラフィックデバイスが切断されました。ページを更新してください。','그래픽 장치가 연결 해제되었습니다. 페이지를 새로고침하세요.'],
    ['车辆准备中','Preparing the bus','車両準備中','버스 준비 중'],
    ['正在准备车窗光影','Preparing the window views','車窓の描画を準備中','차창 풍경 준비 중'],
    ['左下摇杆走动，拖动画面环顾','Move with the joystick · Drag to look around','左下のスティックで移動 · ドラッグで見回す','왼쪽 아래 조이스틱으로 이동 · 드래그하여 둘러보기'],
    ['WASD 走动　·　拖动画面环顾　·　F 跟随导览','WASD to walk · Drag to look · F to follow','WASDで移動 · ドラッグで見回す · Fでガイド','WASD 이동 · 드래그로 둘러보기 · F 가이드'],
    ['车辆未能就绪，请重新上车。','The bus is not ready. Please board again.','車両の準備ができませんでした。再乗車してください。','버스 준비에 실패했습니다. 다시 탑승해 주세요.'],
    ['已跟随导览，将沿过道前往观景位。','Following the guide to the viewing spot.','ガイドに従い、通路を通って観覧位置へ向かいます。','가이드를 따라 관람 위치로 이동합니다.'],
    ['行车已暂停','Bus paused','走行一時停止','운행 일시 정지'],
    ['到站留观','At a stop','停車・観覧中','정차 및 관람 중'],
    ['驶往南门外','Leaving the south gate','南門の外へ走行中','남문 밖으로 이동 중'],
    ['池畔诵唱','Pondside chant','池のほとりの詠唱','연못가 합창'],
    ['当前浏览器不支持全屏。','Fullscreen is not supported by this browser.','このブラウザーは全画面表示に対応していません。','이 브라우저는 전체 화면을 지원하지 않습니다.'],
    ['景观模型文件头无效','Invalid scene model header','景観モデルのヘッダーが無効です','잘못된 명소 모델 헤더'],
    ['合影服装网格格式不匹配','Invalid group photograph costume mesh','集合写真の衣装メッシュ形式が一致しません','단체 사진 의상 메시 형식 오류'],
    ['语言','Language','言語','언어'],
    ['语音不可用，继续显示字幕。','Voice unavailable. Subtitles will continue.','音声を利用できません。字幕は引き続き表示されます。','음성을 사용할 수 없어 자막으로 계속 안내합니다.'],
    ['水照来身','Water reflects those who arrive','水は来たる身を映す','물은 찾아온 몸을 비추네'],
    ['水照归人','Water reflects those who return','水は帰る人を映す','물은 돌아가는 이를 비추네'],
    ['合掌听水','Hands together, listen to the water','手を合わせ、水の音を聞く','손을 모아 물소리를 듣네'],
    ['莫唤其名','Do not call their name','その名を呼ぶな','그 이름을 부르지 마라']
  ];
  const stations = [
    ['神的尸体','Corpse of a God','神の亡骸','신의 시체'],
    ['爱之树','Tree of Love','愛の樹','사랑의 나무'],
    ['祈祷之池','Pond of Prayer','祈りの池','기도의 연못'],
    ['稻草遗迹','Straw Ruins','藁の遺跡','짚의 유적'],
    ['合掌崖','Cliff of Joined Hands','合掌崖','합장의 절벽'],
    ['浮面渡','Floating Face Ferry','浮面の渡し','떠오른 얼굴의 나루'],
    ['人茧园','Garden of Human Cocoons','人繭園','인간 고치 정원'],
    ['全家福','Family Portrait','家族写真','가족사진'],
    ['送客岭','Farewell Ridge','見送りの嶺','배웅의 고개'],
    ['公园出口','Park Exit','公園出口','공원 출구']
  ];
  const notes = [
    ['Look beyond the bridge at the great mound. The roots by the bank are still, yet its upper surface slowly swells. Wait a moment for it to breathe out.','橋の向こうの巨大な丘をご覧ください。岸辺の根は動かないのに、上部がゆっくり膨らみます。少し待つと、ようやく息を吐きます。','다리 뒤 거대한 언덕을 보세요. 물가의 뿌리는 꼼짝 않지만 위쪽은 서서히 부풀어 오릅니다. 잠시 기다리면 이내 숨을 내쉽니다.'],
    ['Behind the roadside wall, branches entwine like arms, then separate and overlap again deep in the crown. The lowest cluster is visible from the left window.','道沿いの塀の向こうで、枝が腕のように絡み、ほどけ、樹冠の奥で再び重なります。左の窓から一番低い枝がよく見えます。','길가 담장 너머로 가지들이 팔처럼 얽혔다 풀리며 나무 꼭대기 깊은 곳에서 다시 겹칩니다. 왼쪽 창문에서 가장 낮은 가지를 볼 수 있습니다.'],
    ['Figures in white stand hand in hand on the near bank. Voices carry across the water. When they sing the same line, the entire row of masks bows together.','白装束の人々が手前の岸で手をつないでいます。水面から歌声が聞こえ、同じ一節に差しかかると、面が一斉にうつむきます。','흰옷을 입은 사람들이 가까운 물가에 손을 잡고 서 있습니다. 물 위로 노랫소리가 들리며 같은 구절을 부르면 가면들이 일제히 고개를 숙입니다.'],
    ['Rows of enormous straw figures hang upside down in the square. Old cloth, straw and ropes trail toward the ground; distant rooftops lie beneath their outstretched arms.','広場には巨大な藁人形が何列も逆さに吊られています。古布や藁、縄が地面へ垂れ、広げた両腕の下に遠くの屋根が見えます。','광장에 거대한 짚 인형들이 줄지어 거꾸로 매달려 있습니다. 낡은 천과 짚, 밧줄이 바닥을 향해 늘어지고 벌린 두 팔 아래 멀리 지붕이 보입니다.'],
    ['The two hands at the mountain pass are nearly joined. Look above the straw rope at the wrists: closed-eyed faces crowd the creases of the palms. A sliver of sky still shines through the fingers.','峠の二つの手が今にも合わさりそうです。手首の縄から上を見上げると、手のひらの皺に目を閉じた顔がひしめいています。指の間からまだ一筋の空がのぞきます。','고갯마루의 두 손이 거의 맞닿습니다. 손목의 짚 끈 위를 보면 손금 사이에 눈을 감은 얼굴들이 빽빽합니다. 손가락 틈새로 아직 하늘빛이 스며듭니다.'],
    ['Two rows of white masks lead from the old pier into the water. Farther out, several upturned faces rise and fall with the surface, their hair drifting beside the mooring posts.','白い面が二列になって古い桟橋から水中へ続いています。さらに先では仰向けの顔が水面に合わせて上下し、髪が係留杭のそばまで流れています。','흰 가면 두 줄이 낡은 부두에서 물속으로 이어집니다. 더 멀리에는 하늘을 향한 얼굴들이 수면을 따라 오르내리고 머리카락은 계류 기둥 옆까지 흘러갑니다.'],
    ['This was once a mulberry yard for drying silk. Palms and facial features are imprinted inside the white cocoons; thin black hair hangs into the mud. When the wind rises, watch the one closest to the road.','ここはかつて絹を干す桑畑でした。白い繭の内側には手のひらや顔の跡が刻まれ、細い黒髪が泥まで垂れています。風が吹いたら道路に一番近い繭に注目してください。','이곳은 한때 비단을 말리던 뽕나무 작업장이었습니다. 흰 고치 안쪽에 손바닥과 얼굴 자국이 찍혀 있고 가는 검은 머리카락이 진흙까지 늘어집니다. 바람이 불면 길에 가장 가까운 고치를 보세요.'],
    ['Several generations stand on the portrait platform. Though their builds and clothes differ, they all wear the same smiling face. The camera faces the bus windows, and there are still a few spaces left in the frame.','撮影台には何世代もの人々が立っています。体格も服装も違うのに、全員が同じ笑顔を身につけています。車窓の前のカメラには、まだ数人分の空きがあります。','촬영대에는 여러 세대의 사람들이 서 있습니다. 체격과 옷차림은 달라도 모두 같은 웃는 얼굴을 쓰고 있습니다. 차창 앞 카메라의 프레임에는 아직 몇 자리 남아 있습니다.'],
    ['The greeters lining the mountain road bow to every bus. Above their collars there is nothing. They hold their own faces in their hands, always turned toward the road.','山道に並ぶ見送り人は、通るバスすべてにお辞儀をします。襟の上には何もありません。自分の顔を両手で抱え、いつも道路を向けています。','산길에 늘어선 배웅객들은 모든 버스에 허리를 숙입니다. 옷깃 위는 텅 비어 있습니다. 자신의 얼굴을 두 손에 받쳐 늘 도로를 바라보게 합니다.'],
    ['The wet road passes beneath a faded concrete gate. A green gatehouse still stands beside it. Once we pass the words “Exit”, we are outside the park.','濡れた道路は色褪せたコンクリートの門をくぐります。緑の守衛所は今も道の脇にあります。「出口」の文字をくぐれば、園の外です。','젖은 도로는 빛바랜 콘크리트 문을 통과합니다. 초록색 경비실은 여전히 길가에 있습니다. “출구”라는 글자를 지나면 공원 밖입니다.']
  ];
  // Two translated lines correspond to the two recorded Chinese cues at each stop.
  const narration = [
    [['First stop: Corpse of a God. Please look across the river to your right.','Above the bridge, countless roots hang from the pale mound, stretching all the way to the water.'],['最初は、神の亡骸です。右側の川の向こうをご覧ください。','橋の上の白い巨大な丘から、無数の根が水辺まで垂れ下がっています。'],['첫 번째 정류장, 신의 시체입니다. 오른쪽 강 건너편을 보세요.','다리 위 창백한 거대한 언덕에서 수많은 뿌리가 물가까지 늘어져 있습니다.']],
    [['Second stop: Tree of Love. Please look to your left.','Look up from the roots. Those tangled branches look like pairs of hands reaching into the mist.'],['次は、愛の樹です。左側をご覧ください。','根元から見上げてください。絡み合う枝は、霧へ伸びる幾組もの手のようです。'],['두 번째 정류장, 사랑의 나무입니다. 왼쪽을 보세요.','뿌리에서 위를 올려다보면 얽힌 가지들이 안개 속으로 뻗는 손처럼 보입니다.']],
    [['Third stop: Pond of Prayer. The pond is on your right.','The figures in white hold hands on the bank. As we pass them, notice the gold on their masks.'],['次は、祈りの池です。池は右側です。','岸辺の白装束の人々は手をつないでいます。通り過ぎるとき、面の金色にご注目ください。'],['세 번째 정류장, 기도의 연못입니다. 연못은 오른쪽에 있습니다.','물가의 흰옷 입은 사람들이 손을 잡고 있습니다. 그들을 지나갈 때 가면의 금색을 눈여겨보세요.']],
    [['Fourth stop: Straw Ruins. Please look toward the square on your left.','Rows of straw figures hang upside down from wooden frames. Through their outstretched arms, you can still see the distant sky.'],['次は、藁の遺跡です。左側の広場をご覧ください。','藁人形が木枠から何列も逆さに吊られています。広げた両腕の向こうには遠くの空が見えます。'],['네 번째 정류장, 짚의 유적입니다. 왼쪽 광장을 보세요.','짚 인형들이 나무틀에 줄지어 거꾸로 매달려 있습니다. 벌린 팔 사이로 먼 하늘이 보입니다.']],
    [['Fifth stop: Cliff of Joined Hands. Look to your right, at the light between the two hands.','The mountain people say that each new face on the fingers means a wish has come true.'],['次は、合掌崖です。右側、二つの手の間の光をご覧ください。','山の人々は、指に顔が一つ増えるたび、願いが一つ叶うと言います。'],['다섯 번째 정류장, 합장의 절벽입니다. 오른쪽 두 손 사이의 빛을 보세요.','산 사람들은 손가락에 얼굴이 하나 늘 때마다 소원 하나가 이루어진다고 합니다.']],
    [['Sixth stop: Floating Face Ferry. Please look at the water to your left.','Two rows of white masks guide the ferry. The ferryman will only set off once the people in the water have taken a breath.'],['次は、浮面の渡しです。左側の水面をご覧ください。','二列の白い面が渡し船を導きます。船頭は水の中の人々が息継ぎするまで船を出しません。'],['여섯 번째 정류장, 떠오른 얼굴의 나루입니다. 왼쪽 수면을 보세요.','흰 가면 두 줄이 나룻배의 길을 안내합니다. 뱃사공은 물속 사람들이 숨을 돌려야 배를 띄웁니다.']],
    [['Seventh stop: Garden of Human Cocoons. Please look at the drying racks to your right.','When the wind comes down from the mountains, the cocoons all sway to one side. Notice the one nearest the road.'],['次は、人繭園です。右側の干し棚をご覧ください。','山から風が吹くと、繭はすべて同じ方向に揺れます。道路に一番近い繭にご注目ください。'],['일곱 번째 정류장, 인간 고치 정원입니다. 오른쪽 건조대를 보세요.','산에서 바람이 불면 고치가 모두 한쪽으로 흔들립니다. 도로에 가장 가까운 고치를 유심히 보세요.']],
    [['Eighth stop: Family Portrait. The photo platform is on your left.','Those of you by the windows will be in the picture, too. Please keep smiling until you hear the shutter.'],['次は、家族写真です。撮影台は左側です。','窓際の皆様も写真に写ります。シャッター音が聞こえるまで、笑顔のままでいてください。'],['여덟 번째 정류장, 가족사진입니다. 촬영대는 왼쪽에 있습니다.','창가에 계신 분들도 사진에 찍힙니다. 셔터 소리가 들릴 때까지 미소를 지어 주세요.']],
    [['Ninth stop: Farewell Ridge. Please look at the hillside to your right.','As the greeters bow, the faces they hold in their white gloves will still be looking at you.'],['次は、見送りの嶺です。右側の斜面をご覧ください。','見送り人がお辞儀をするとき、白い手袋で捧げ持つ顔は、なおも皆様を見つめています。'],['아홉 번째 정류장, 배웅의 고개입니다. 오른쪽 산비탈을 보세요.','배웅객들이 인사할 때 흰 장갑에 받쳐 든 얼굴은 여전히 여러분을 바라보고 있습니다.']],
    [['The park exit lies ahead. We are about to pass through the old gate.','This concludes our tour. Thank you for riding with us, and have a safe journey home.'],['前方は公園の出口です。まもなく古い門をくぐります。','今回のツアーはこれで終了です。ご乗車ありがとうございました。どうぞお気をつけてお帰りください。'],['앞쪽은 공원 출구입니다. 곧 낡은 문을 통과합니다.','이것으로 관광을 마치겠습니다. 함께해 주셔서 감사합니다. 안전한 귀갓길 되세요.']]
  ];
  const table = new Map([...strings,...stations].map(row=>[row[0],row.slice(1)]));
  let current = 'zh-CN';
  try{const saved=localStorage.getItem('wujin-language');if(locales.includes(saved))current=saved;}catch{}
  const index = ()=>locales.indexOf(current)-1;
  const t = value => index()<0?value:(table.get(value)?.[index()]??value);
  const choose = (zh,en,ja,ko)=>[zh,en,ja,ko][index()+1];
  const staticNodes=[], staticAttrs=[];
  // Capture only the original markup. Runtime station labels are rendered by app.js.
  const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
  while(walker.nextNode()){
    const node=walker.currentNode,original=node.nodeValue,trimmed=original.trim();
    if(table.has(trimmed))staticNodes.push({node,original,trimmed});
  }
  for(const element of document.querySelectorAll('[title],[aria-label],meta[name=description]')){
    for(const attr of ['title','aria-label','content']){
      const original=element.getAttribute(attr);
      if(table.has(original))staticAttrs.push({element,attr,original});
    }
  }
  const title=document.title;
  function apply(){
    document.documentElement.lang=current;
    document.title=t(title);
    for(const {node,original,trimmed} of staticNodes)node.nodeValue=original.replace(trimmed,t(trimmed));
    for(const {element,attr,original} of staticAttrs)element.setAttribute(attr,t(original));
    document.getElementById('language').value=current;
  }
  function set(lang){
    if(!locales.includes(lang)||lang===current)return false;
    current=lang;
    try{localStorage.setItem('wujin-language',lang);}catch{}
    apply();return true;
  }
  function stopNote(i,original){return index()<0?original:notes[i][index()];}
  // Speech lengths in seconds, excluding the 130 ms lead-in and 430 ms gaps.
  const lengths = {
    "en-US": [[7.255, 7.658], [4.584, 7.876], [4.299, 8.142], [6.401, 9.443], [7.343, 6.057], [8.059, 9.267], [7.973, 8.571], [5.124, 7.018], [6.508, 6.31], [6.28, 5.362]],
    "ja-JP": [[6.714, 6.567], [4.954, 7.025], [6.396, 8.99], [5.645, 9.871], [8.219, 7.063], [5.835, 10.119], [6.682, 8.866], [6.01, 8.004], [5.278, 7.824], [5.866, 8.682]],
    "ko-KR": [[6.102, 6.036], [4.555, 6.122], [5.826, 7.943], [4.967, 7.131], [7.272, 5.975], [6.206, 8.275], [6.064, 7.805], [8.093, 6.452], [5.916, 6.393], [6.751, 7.178]]
  };
  function track(i){
    // Original MP3 filenames follow the old route order, so use their manifest.
    if(current==='zh-CN')return ParkAudio.stops[i];
    const [a,b]=lengths[current][i];
    const [first,second]=narration[i][index()];
    const end=.13+a, start=end+.43;
    return {
      file:'assets/audio/'+current.slice(0,2)+'/guide-'+String(i+1).padStart(2,'0')+'.mp3?v=fish15',
      duration:start+b+.43,
      cues:[{start:.13,end,text:first},{start,end:start+b,text:second}]
    };
  }
  window.ParkI18n={t,choose,set,stopNote,track,get locale(){return current;}};
  apply();
})();
