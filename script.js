        // ========================================
        // グローバル変数の宣言
        // ========================================
        let scene, camera, renderer, targets = []; // 3D関連の変数
        let score = 0, shots = 0, hits = 0, timeLeft = 60; // ゲームの状態
        let gameActive = false, gameInterval, spawnInterval; // ゲーム管理用
        let selectedTimeLimit = 60; // 選択された制限時間
        const canvas = document.getElementById('gameCanvas');

        // ★ 最大ターゲット数の設定 ★
        // この数値を変更すると同時に出現するターゲットの最大数が変わります
        const MAX_TARGETS = 5; // 最大5体まで同時に出現

        // ========================================
        // マウス視点操作用の変数
        // ========================================
        let mouseX = 0, mouseY = 0; // マウスの現在位置
        let cameraRotationX = 0, cameraRotationY = 0; // カメラの回転角度
        let isPointerLocked = false; // ポインターロック中かどうか

        // ★ マウス感度の設定 ★
        let mouseSensitivity = 800; // DPI設定（デフォルト800）
        let showTrails = true; // 弾道表示のオン/オフ

        // ========================================
        // 統計データ用の変数
        // ========================================
        let headShotCount = 0; // ヘッドショット数
        let bodyShotCount = 0; // ボディショット数
        let legShotCount = 0; // レッグショット数

        // ========================================
        // 弾道エフェクト用の配列
        // ========================================
        let bulletTrails = []; // 弾道オブジェクトを保存

        // ========================================
        // 初期化関数：3D環境のセットアップ
        // ========================================
        function init() {
            // シーンの作成（3D空間の箱）
            scene = new THREE.Scene();
            scene.background = new THREE.Color(0x111122); // 背景色を暗い青に
            scene.fog = new THREE.Fog(0x111122, 10, 50); // 霧効果で遠くがぼやける

            // カメラの作成（プレイヤーの視点）
            camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
            camera.position.z = 5; // カメラを少し後ろに配置

            // レンダラーの作成（3Dを画面に描画するもの）
            renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true });
            renderer.setSize(window.innerWidth, window.innerHeight);

            // 環境光の追加（全体を明るくする）
            const ambientLight = new THREE.AmbientLight(0x404040, 2);
            scene.add(ambientLight);

            // ポイントライトの追加（特定の位置から光を当てる）
            const pointLight = new THREE.PointLight(0xffffff, 1, 100);
            pointLight.position.set(10, 10, 10);
            scene.add(pointLight);

            // グリッド（床の格子）の追加
            const gridHelper = new THREE.GridHelper(50, 50, 0x00ffff, 0x003333);
            gridHelper.position.y = -3; // 床を下に配置
            scene.add(gridHelper);

            // イベントリスナーの設定
            window.addEventListener('resize', onWindowResize); // 画面サイズ変更に対応
            canvas.addEventListener('click', onCanvasClick); // クリック時の処理

            // ========================================
            // マウス視点操作のイベントリスナー設定
            // ========================================
            // キャンバスクリックでポインターロック開始
            canvas.addEventListener('click', () => {
                if (!isPointerLocked) {
                    canvas.requestPointerLock(); // マウスカーソルを隠してロック
                }
            });

            // ポインターロック状態の変化を監視
            document.addEventListener('pointerlockchange', () => {
                isPointerLocked = document.pointerLockElement === canvas;
            });

            // マウス移動時のイベント（視点操作）
            document.addEventListener('mousemove', onMouseMove);

            // アニメーションループ開始
            animate();

            // ========================================
            // 設定パネルのイベントリスナー
            // ========================================
            // 感度スライダー
            document.getElementById('sensitivity').addEventListener('input', (e) => {
                mouseSensitivity = parseInt(e.target.value);
                document.getElementById('sensitivityValue').textContent = mouseSensitivity;
            });

            // 弾道表示トグル
            document.getElementById('trailToggle').addEventListener('change', (e) => {
                showTrails = e.target.checked;
                document.getElementById('trailStatus').textContent = showTrails ? 'ON' : 'OFF';
            });
            // 制限時間スライダー
            document.getElementById('timeLimit').addEventListener('input', (e) => {
                selectedTimeLimit = parseInt(e.target.value);
                document.getElementById('timeLimitValue').textContent = selectedTimeLimit + '秒';
            });
        }

        // ========================================
        // ゲーム開始関数
        // ========================================
        function startGame() {
            // スタート画面を非表示
            document.getElementById('startScreen').style.display = 'none';

            // ゲーム状態の初期化
            gameActive = true;
            score = 0;
            shots = 0;
            hits = 0;
            timeLeft = selectedTimeLimit;
            updateHUD();

            // タイマーの開始（1秒ごとに時間を減らす）
            gameInterval = setInterval(() => {
                timeLeft--;
                updateHUD();
                if (timeLeft <= 0) {
                    endGame(); // 時間切れでゲーム終了
                }
            }, 1000);

            // ★ ターゲット出現頻度の設定 ★
            // この数値を変更すると出現頻度が変わります
            // 1000 = 1秒ごと、500 = 0.5秒ごと、2000 = 2秒ごと
            spawnInterval = setInterval(spawnTarget, 1200);

            // 初期ターゲットの数（ゲーム開始時に出現する数）
            spawnTarget();
            spawnTarget();
            spawnTarget();
        }

        // ========================================
        // ゲーム終了関数
        // ========================================
        function endGame() {
            gameActive = false;
            clearInterval(gameInterval); // タイマー停止
            clearInterval(spawnInterval); // ターゲット生成停止

            // 全てのターゲットを削除
            targets.forEach(t => {
                scene.remove(t.group);
            });
            targets = [];

            // 統計パネルを非表示
            document.getElementById('statsPanel').style.display = 'none';

            // 結果画面を表示
            const finalScore = document.getElementById('startScreen');
            const hsRate = hits > 0 ? Math.round((headShotCount / hits) * 100) : 0;
            const bsRate = hits > 0 ? Math.round((bodyShotCount / hits) * 100) : 0;
            const lsRate = hits > 0 ? Math.round((legShotCount / hits) * 100) : 0;

            finalScore.innerHTML = `
        <h1>ゲーム終了！</h1>
        <div style="background: rgba(20,20,40,0.9); padding: 30px; border-radius: 15px; border: 2px solid #0ff;">
        <p style="font-size: 36px; margin: 10px 0; color: #0ff;">最終スコア: ${score}</p>
        <p style="font-size: 24px; margin: 10px 0;">総射撃数: ${shots}発</p>
        <p style="font-size: 24px; margin: 10px 0;">命中数: ${hits}発</p>
          <p style="font-size: 24px; margin: 10px 0;">命中率: ${hits > 0 ? Math.round((hits / shots) * 100) : 0}%</p>
        <hr style="margin: 20px 0; border-color: #0ff;">
        <p style="font-size: 20px; margin: 10px 0; color: #ff0;">🎯 ヘッドショット: ${headShotCount}発 (${hsRate}%)</p>
        <p style="font-size: 20px; margin: 10px 0; color: #0ff;">💪 ボディショット: ${bodyShotCount}発 (${bsRate}%)</p>
        <p style="font-size: 20px; margin: 10px 0; color: #0f0;">🦵 レッグショット: ${legShotCount}発 (${lsRate}%)</p>
        </div>
        <button onclick="location.reload()">もう一度プレイ</button>
    `;
            finalScore.style.display = 'flex';
        }

        // ========================================
        // 人型ターゲット作成関数
        // ========================================
        function createHumanTarget() {
            // パーツをまとめるグループを作成
            // グループにすることで全パーツを一緒に動かせる
            const group = new THREE.Group();

            // ========================================
            // 頭部の作成 - 200点
            // ========================================
            const headGeometry = new THREE.SphereGeometry(0.3, 16, 16); // 半径0.3の球体
            const headMaterial = new THREE.MeshPhongMaterial({
                color: 0xff3333, // 赤色
                emissive: 0xff0000, // 発光色（赤）
                emissiveIntensity: 0.2 // 発光の強さ
            });
            const head = new THREE.Mesh(headGeometry, headMaterial);
            head.position.y = 1.2; // 頭の位置（上の方）
            head.userData = { part: 'head', points: 200 }; // パーツ情報を保存（頭部、200点）
            group.add(head); // グループに追加

            // ========================================
            // 胴体の作成 - 100点
            // ========================================
            const bodyGeometry = new THREE.BoxGeometry(0.5, 0.8, 0.3); // 幅0.5、高さ0.8、奥行0.3の箱
            const bodyMaterial = new THREE.MeshPhongMaterial({
                color: 0x3366ff, // 青色
                emissive: 0x0033ff, // 発光色（青）
                emissiveIntensity: 0.2 // 発光の強さ
            });
            const body = new THREE.Mesh(bodyGeometry, bodyMaterial);
            body.position.y = 0.5; // 胴体の位置（中央）
            body.userData = { part: 'body', points: 100 }; // パーツ情報（胴体、100点）
            group.add(body); // グループに追加

            // ========================================
            // 左足の作成 - 50点
            // ========================================
            const legGeometry = new THREE.BoxGeometry(0.2, 0.6, 0.2); // 細い箱（足の形）
            const legMaterial = new THREE.MeshPhongMaterial({
                color: 0x33ff33, // 緑色
                emissive: 0x00ff00, // 発光色（緑）
                emissiveIntensity: 0.2 // 発光の強さ
            });
            const leftLeg = new THREE.Mesh(legGeometry, legMaterial);
            leftLeg.position.set(-0.15, -0.2, 0); // 左側、下の方に配置
            leftLeg.userData = { part: 'leg', points: 50 }; // パーツ情報（足、50点）
            group.add(leftLeg); // グループに追加

            // ========================================
            // 右足の作成 - 50点
            // ========================================
            const rightLeg = new THREE.Mesh(legGeometry, legMaterial.clone()); // 左足と同じ形状・材質
            rightLeg.position.set(0.15, -0.2, 0); // 右側、下の方に配置
            rightLeg.userData = { part: 'leg', points: 50 }; // パーツ情報（足、50点）
            group.add(rightLeg); // グループに追加

            // ========================================
            // 左腕の作成 - 100点（胴体扱い）
            // ========================================
            const armGeometry = new THREE.BoxGeometry(0.15, 0.6, 0.15); // 細い箱（腕の形）
            const leftArm = new THREE.Mesh(armGeometry, bodyMaterial.clone()); // 胴体と同じ色
            leftArm.position.set(-0.4, 0.5, 0); // 左側、胴体の横に配置
            leftArm.userData = { part: 'body', points: 100 }; // パーツ情報（胴体扱い、100点）
            group.add(leftArm); // グループに追加

            // ========================================
            // 右腕の作成 - 100点（胴体扱い）
            // ========================================
            const rightArm = new THREE.Mesh(armGeometry, bodyMaterial.clone()); // 左腕と同じ形状・材質
            rightArm.position.set(0.4, 0.5, 0); // 右側、胴体の横に配置
            rightArm.userData = { part: 'body', points: 100 }; // パーツ情報（胴体扱い、100点）
            group.add(rightArm); // グループに追加

            // 完成した人型グループを返す
            return group;
        }

        // ========================================
        // ターゲット生成関数
        // ========================================
        function spawnTarget() {
            // ゲーム中でなければ何もしない
            if (!gameActive) return;

            // ★ ターゲット数制限チェック ★
            // 既に最大数のターゲットがいる場合は新しく生成しない
            if (targets.length >= MAX_TARGETS) {
                return; // 何もせず関数を終了
            }

            // 人型ターゲットを作成
            const targetGroup = createHumanTarget();

            // ターゲットの初期位置をランダムに設定
            targetGroup.position.x = (Math.random() - 0.5) * 15; // 横：-7.5 ~ 7.5
            targetGroup.position.y = 0; // 縦：中央（地面レベル）
            targetGroup.position.z = -Math.random() * 10 - 5; // 奥行き：-5 ~ -15（カメラから遠い位置）

            // ターゲットの速度設定（横方向のみ）
            const velocity = {
                x: (Math.random() - 0.5) * 0.08, // 横方向の速度（-0.04 ~ 0.04）ランダムな左右移動
                y: 0 // 縦方向は動かない（横移動のみ）
            };

            // シーンに追加（3D空間に配置）
            scene.add(targetGroup);

            // ターゲット配列に追加（寿命は6～12秒）
            // life: ターゲットが自動的に消えるまでの時間（秒）
            targets.push({
                group: targetGroup, // 3Dオブジェクトのグループ
                velocity, // 移動速度
                life: 6 + Math.random() * 6 // 6～12秒でランダムに消える
            });
        }

        // ========================================
        // ターゲット更新関数（毎フレーム呼ばれる）
        // ========================================
        function updateTargets(delta) {
            // 配列を後ろから処理（削除しても安全）
            // 前から処理すると、削除時にインデックスがずれてバグる
            for (let i = targets.length - 1; i >= 0; i--) {
                const target = targets[i]; // 現在のターゲットを取得

                // ========================================
                // ターゲットの移動処理
                // ========================================
                target.group.position.x += target.velocity.x; // 横方向に移動
                target.group.position.y += target.velocity.y; // 縦方向に移動（現在は0）

                // ========================================
                // 寿命を減らす
                // ========================================
                target.life -= delta; // deltaは前フレームからの経過時間（秒）

                // ========================================
                // 画面端での跳ね返り処理（横方向）
                // ========================================
                if (Math.abs(target.group.position.x) > 10) {
                    // 位置が-10以下または10以上になったら
                    target.velocity.x *= -1; // 速度を反転（跳ね返る）
                }

                // ========================================
                // 寿命が尽きたターゲットを削除
                // ========================================
                if (target.life <= 0) {
                    scene.remove(target.group); // 3D空間から削除
                    targets.splice(i, 1); // 配列からも削除
                    // 削除されたので、次のターゲット生成を試みる
                    spawnTarget(); // 新しいターゲットを生成（MAX_TARGETS以下なら）
                }
            }
        }

        // ========================================
        // マウス移動時の処理（視点操作）
        // ========================================
        function onMouseMove(event) {
            // ポインターロック中のみ視点を動かす
            if (!isPointerLocked) return;

            // マウスの移動量を取得
            const movementX = event.movementX || 0;
            const movementY = event.movementY || 0;

            // DPI設定に基づいて感度を計算
            // 基準: 800 DPI = 0.002の感度
            const sensitivity = (mouseSensitivity / 800) * 0.002;

            // カメラの回転角度を更新（マウス感度を適用）
            cameraRotationY -= movementX * sensitivity; // 左右回転（ヨー）
            cameraRotationX -= movementY * sensitivity; // 上下回転（ピッチ）

            // 上下の回転角度を制限（真上・真下を見すぎないように）
            const maxPitch = Math.PI / 2 - 0.1; // 約90度まで
            cameraRotationX = Math.max(-maxPitch, Math.min(maxPitch, cameraRotationX));

            // カメラの回転を適用
            camera.rotation.order = 'YXZ'; // 回転の順序を設定
            camera.rotation.y = cameraRotationY; // 左右回転
            camera.rotation.x = cameraRotationX; // 上下回転
        }

        // ========================================
        // クリック時の処理（射撃）
        // ========================================
        function onCanvasClick(event) {
            // ゲーム中でなければ何もしない
            if (!gameActive) return;

            // ポインターロック中でなければ射撃しない
            if (!isPointerLocked) return;

            // ========================================
            // 射撃回数のカウント
            // ========================================
            shots++; // 射撃回数を増やす（命中率計算に使用）

            // ========================================
            // 画面中央から光線を飛ばす（FPS式）
            // ========================================
            const raycaster = new THREE.Raycaster();

            // カメラの向いている方向に光線を飛ばす
            const direction = new THREE.Vector3(0, 0, -1); // 前方向
            direction.applyQuaternion(camera.quaternion); // カメラの回転を適用
            raycaster.set(camera.position, direction); // カメラ位置から方向に光線を設定

            // ========================================
            // 全ターゲットの全パーツを配列化
            // ========================================
            const allParts = []; // 全パーツを入れる配列
            targets.forEach(target => {
                // 各ターゲットグループの子要素（頭、胴体、腕、足）を全て追加
                target.group.children.forEach(part => {
                    allParts.push(part);
                });
            });

            // ========================================
            // 交差判定（当たり判定）
            // ========================================
            // 光線が全パーツと交差するか確認
            const intersects = raycaster.intersectObjects(allParts);

            // ========================================
            // 弾道エフェクトの作成
            // ========================================
            if (showTrails) {
                createBulletTrail(camera.position, direction, intersects.length > 0 ? intersects[0].point : null);
            }

            // ========================================
            // 何かに当たった場合の処理
            // ========================================
            if (intersects.length > 0) {
                const hitPart = intersects[0].object; // 一番手前の当たったパーツ
                const partData = hitPart.userData; // パーツのデータ（部位、得点）

                // ========================================
                // どのターゲットグループに属するか探す
                // ========================================
                let hitTargetIndex = -1; // 当たったターゲットのインデックス
                for (let i = 0; i < targets.length; i++) {
                    // このターゲットの子要素に当たったパーツが含まれているか
                    if (targets[i].group.children.includes(hitPart)) {
                        hitTargetIndex = i; // 見つかった
                        break; // ループを抜ける
                    }
                }

                // ========================================
                // ターゲット削除と得点処理
                // ========================================
                if (hitTargetIndex !== -1) {
                    hits++; // 命中数を増やす
                    score += partData.points; // パーツに応じた得点を追加

                    // ターゲットを3D空間から削除
                    scene.remove(targets[hitTargetIndex].group);
                    // ターゲット配列からも削除
                    targets.splice(hitTargetIndex, 1);

                    // ========================================
                    // 部位に応じたメッセージ設定
                    // ========================================
                    let message = ''; // 表示するメッセージ
                    let popupClass = ''; // CSSクラス（色の変更用）

                    if (partData.part === 'head') {
                        // 頭部ヒット
                        message = 'HEADSHOT! +200';
                        popupClass = 'headshot'; // 黄色
                        headShotCount++; // ヘッドショット数を増やす
                    } else if (partData.part === 'body') {
                        // 胴体ヒット
                        message = 'BODY +100';
                        popupClass = 'bodyshot'; // シアン色
                        bodyShotCount++; // ボディショット数を増やす
                    } else {
                        // 足ヒット
                        message = 'LEG +50';
                        popupClass = ''; // 緑色（デフォルト）
                        legShotCount++; // レッグショット数を増やす
                    }

                    // スコアポップアップを画面に表示
                    // FPS視点なので画面中央に表示
                    showScorePopup(message, window.innerWidth / 2, window.innerHeight / 2, popupClass);

                    // ========================================
                    // 新しいターゲットを生成
                    // ========================================
                    spawnTarget(); // 倒した分、新しいのを生成（MAX_TARGETS以下なら）

                    // 統計データを更新
                    updateStats();
                }
            }

            // ========================================
            // HUDの更新
            // ========================================
            updateHUD(); // スコア、命中率、時間の表示を更新
            updateStats(); // 統計パネルを更新
        }

        // ========================================
        // 弾道エフェクト作成関数
        // ========================================
        function createBulletTrail(start, direction, hitPoint) {
            // 弾道の終点を計算（当たった場所、または最大距離）
            const maxDistance = 100; // 最大弾道距離
            let end;

            if (hitPoint) {
                // 何かに当たった場合はその位置まで
                end = hitPoint.clone();
            } else {
                // 当たらなかった場合は方向に最大距離伸ばす
                end = start.clone().add(direction.clone().multiplyScalar(maxDistance));
            }

            // 弾道の線を作成
            const points = [start.clone(), end];
            const geometry = new THREE.BufferGeometry().setFromPoints(points);
            const material = new THREE.LineBasicMaterial({
                color: hitPoint ? 0xffff00 : 0xff0000, // 命中: 黄色、外れ: 赤
                linewidth: 2,
                transparent: true,
                opacity: 0.8
            });
            const line = new THREE.Line(geometry, material);

            // シーンに追加
            scene.add(line);

            // 弾道オブジェクトを配列に保存（寿命付き）
            bulletTrails.push({
                line: line,
                life: 0.3 // 0.3秒で消える
            });
        }

        // ========================================
        // 弾道エフェクト更新関数
        // ========================================
        function updateBulletTrails(delta) {
            // 後ろから処理（削除しても安全）
            for (let i = bulletTrails.length - 1; i >= 0; i--) {
                const trail = bulletTrails[i];
                trail.life -= delta; // 寿命を減らす

                // 透明度を徐々に下げる
                trail.line.material.opacity = Math.max(0, trail.life / 0.3);

                // 寿命が尽きたら削除
                if (trail.life <= 0) {
                    scene.remove(trail.line);
                    trail.line.geometry.dispose();
                    trail.line.material.dispose();
                    bulletTrails.splice(i, 1);
                }
            }
        }

        // ========================================
        // 統計パネル更新関数
        // ========================================
        function updateStats() {
            document.getElementById('totalShots').textContent = shots;
            document.getElementById('totalHits').textContent = hits;
            document.getElementById('statAccuracy').textContent =
                shots > 0 ? Math.round((hits / shots) * 100) + '%' : '0%';

            // 各部位の割合を計算
            const hsRate = hits > 0 ? Math.round((headShotCount / hits) * 100) : 0;
            const bsRate = hits > 0 ? Math.round((bodyShotCount / hits) * 100) : 0;
            const lsRate = hits > 0 ? Math.round((legShotCount / hits) * 100) : 0;

            document.getElementById('headshots').textContent = `${headShotCount} (${hsRate}%)`;
            document.getElementById('bodyshots').textContent = `${bodyShotCount} (${bsRate}%)`;
            document.getElementById('legshots').textContent = `${legShotCount} (${lsRate}%)`;
        }

        // ========================================
        // スコアポップアップ表示
        // ========================================
        function showScorePopup(text, x, y, className = '') {
            const popup = document.createElement('div');
            popup.className = 'score-popup ' + className;
            popup.textContent = text;
            popup.style.left = x + 'px';
            popup.style.top = y + 'px';
            document.body.appendChild(popup);
            setTimeout(() => popup.remove(), 1000); // 1秒後に削除
        }

        // ========================================
        // HUD（画面上の情報）更新
        // ========================================
        function updateHUD() {
            document.getElementById('score').textContent = score;
            document.getElementById('accuracy').textContent = shots > 0 ? Math.round((hits / shots) * 100) : 0;
            document.getElementById('timer').textContent = timeLeft;
        }

        // ========================================
        // 画面サイズ変更時の処理
        // ========================================
        function onWindowResize() {
            camera.aspect = window.innerWidth / window.innerHeight;
            camera.updateProjectionMatrix();
            renderer.setSize(window.innerWidth, window.innerHeight);
        }

        // ========================================
        // アニメーションループ（毎フレーム実行）
        // ========================================
        let lastTime = 0;
        function animate(currentTime = 0) {
            requestAnimationFrame(animate); // 次のフレームを予約

            // 前フレームからの経過時間を計算
            const delta = (currentTime - lastTime) / 1000;
            lastTime = currentTime;

            // ゲーム中なら
            if (gameActive) {
                updateTargets(delta); // ターゲットを更新
                updateBulletTrails(delta); // 弾道エフェクトを更新
            }

            // 画面に描画
            renderer.render(scene, camera);
        }

        // ========================================
        // ゲーム開始時の初期化実行
        // ========================================
        init();
