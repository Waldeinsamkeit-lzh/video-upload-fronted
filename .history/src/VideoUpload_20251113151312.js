import React, { useState, useRef, useEffect } from 'react';

const VideoUpload = () => {
  // ------------ 核心状态 ------------
  const [file, setFile] = useState(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [result, setResult] = useState(null); // 现在不展示 JSON 了，但保留结果在 state 里方便以后用
  const [message, setMessage] = useState('');
  const [uploadProgress, setUploadProgress] = useState(0);
  const [currentChunk, setCurrentChunk] = useState(0);
  const [isInferencing, setIsInferencing] = useState(false);

  // 视频预览 & 预测结果
  const [videoPreviewUrl, setVideoPreviewUrl] = useState('');
  const [predictionResult, setPredictionResult] = useState([]); // 纯预测数组
  const [currentFramePrediction, setCurrentFramePrediction] = useState('');
  const videoRef = useRef(null);

  // SpringBoot 预测接口原始响应（暂时不再展示）
  const [inferenceResponse, setInferenceResponse] = useState(null);

  // 历史记录
  const [historyTasks, setHistoryTasks] = useState([]);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);
  const [expandedTaskId, setExpandedTaskId] = useState(null);

  // 上传相关
  const totalChunksRef = useRef(0);
  const uploadIdRef = useRef('');
  const chunkSizeRef = useRef(5 * 1024 * 1024); // 5MB
  const abortControllerRef = useRef(null);

  // 服务器地址
  const REMOTE_API_URL = 'http://120.55.94.127:8001';
  const SPRING_BOOT_URL = 'http://localhost:8080/api/v1/video-tasks/upload-video';
  const SPRING_BOOT_HISTORY_URL = 'http://localhost:8080/api/v1/video-tasks/history';

  // ------------ 动作映射 & 颜色 ------------
  // const actionMapping = {
  //   0: 'background',
  //   1: 'Remove the junction box',
  //   2: 'Remove the spring assembly to brake the arm',
  //   3: 'Remove the top block and core assembly',
  //   4: 'Maintain the core assembly and the brake cavity',
  //   5: 'Assemble the core and top block',
  //   6: 'Install the brake body back',
  //   7: 'Install the spring assembly and brake arm',
  //   8: 'Install junction box',
  //   9: 'Call confirmed no one',
  //   10: 'Run the car to the top floor',
  //   11: 'Switch to emergency brake',
  //   12: 'power outage',
  //   13: 'Confirm that the core moves flexibly',
  //   14: 'Fasten the core',
  //   15: 'Loosen the locking bolt',
  //   16: 'Fasten the locking bolt',
  //   17: 'Remove the brake',
  //   18: 'Install brake',
  //   19: 'Replace the holding brake'
  // };
  const actionMapping = {
    0: '背景',
    1: '拆下接线盒',
    2: '拆下弹簧总成及制动臂',
    3: '拆下上压块和铁芯总成',
    4: '维护铁芯总成和制动腔',
    5: '安装铁芯并装回上压块',
    6: '安装制动器本体',
    7: '安装弹簧总成和制动臂',
    8: '安装接线盒',
    9: '呼叫确认无人',
    10: '运行轿厢至顶层',
    11: '切换至紧急制动',
    12: '断电',
    13: '确认铁芯动作灵活',
    14: '紧固铁芯',
    15: '松开锁紧螺栓',
    16: '锁紧螺栓',
    17: '拆下制动器',
    18: '安装制动器',
    19: '更换抱闸'
  };
  

  const actionColors = {
    0: '#f5f5f5', // 背景：很浅的灰色
  
    1: '#1f77b4', // 深蓝
    2: '#ff7f0e', // 亮橙
    3: '#2ca02c', // 正绿色
    4: '#d62728', // 鲜红
    5: '#9467bd', // 紫色
    6: '#8c564b', // 棕色
    7: '#e377c2', // 粉色
    8: '#17becf', // 青色
    9: '#bcbd22', // 橄榄黄绿
  
    10: '#ff9896', // 浅红
    11: '#c5b0d5', // 浅紫
    12: '#98df8a', // 浅绿
    13: '#aec7e8', // 浅蓝
    14: '#f7b6d2', // 浅粉
    15: '#dbdb8d', // 浅橄榄
    16: '#9edae5', // 浅青
    17: '#c49c94', // 浅棕
    18: '#fdd0a2', // 浅橙
    19: '#2c3e50'  // 深海军蓝（作为一个比较特别的颜色）
  };
  

  // ------------ 按钮基础样式（插入到 <style>） ------------
  const buttonStyles = `
    .primary-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      padding: 10px 20px;
      background-color: #3182ce;
      color: #fff;
      border: none;
      border-radius: 6px;
      cursor: pointer;
      transition: all 0.2s ease;
      font-size: 14px;
      font-weight: 500;
    }
    .primary-btn:disabled {
      background-color: #a0aec0;
      cursor: not-allowed;
    }
    .primary-btn:not(:disabled):hover {
      background-color: #2b6cb0;
    }

    .cancel-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      padding: 10px 20px;
      background-color: #edf2f7;
      color: #4a5568;
      border: none;
      border-radius: 6px;
      cursor: pointer;
      transition: all 0.2s ease;
      font-size: 14px;
      font-weight: 500;
    }
    .cancel-btn:disabled {
      color: #a0aec0;
      cursor: not-allowed;
    }
    .cancel-btn:not(:disabled):hover {
      background-color: #e2e8f0;
    }

    .refresh-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      padding: 6px 12px;
      background-color: #edf2f7;
      color: #3182ce;
      border: none;
      border-radius: 4px;
      cursor: pointer;
      font-size: 13px;
    }
    .refresh-btn:disabled {
      color: #a0aec0;
      cursor: not-allowed;
    }
    .refresh-btn:not(:disabled):hover {
      background-color: #e2e8f0;
    }

    @keyframes spin {
      0% { transform: rotate(0deg); }
      100% { transform: rotate(360deg); }
    }
  `;

  // ------------ 历史记录 ------------
  const fetchHistoryTasks = async () => {
    setIsLoadingHistory(true);
    setMessage('正在加载历史记录...');
    try {
      const response = await fetch(SPRING_BOOT_HISTORY_URL, {
        method: 'GET',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' }
      });

      if (!response.ok) {
        const error = await response.text().catch(() => '未知错误');
        throw new Error(`HTTP ${response.status}：${error}`);
      }
      const data = await response.json();
      setHistoryTasks(data);
      setMessage(`成功加载 ${data.length} 条历史记录`);
    } catch (err) {
      setMessage(`历史记录加载失败：${err.message}`);
      console.error('历史记录请求详情：', err);
      setHistoryTasks([]);
    } finally {
      setIsLoadingHistory(false);
    }
  };

  useEffect(() => {
    fetchHistoryTasks();
    return () => {
      if (videoPreviewUrl) URL.revokeObjectURL(videoPreviewUrl);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ------------ 文件选择 ------------
  const handleFileSelect = (e) => {
    const selected = e.target.files[0];
    if (!selected) return;

    if (selected.type !== 'video/mp4') {
      setMessage('❌ 请选择 MP4 格式的视频文件！');
      setFile(null);
      setVideoPreviewUrl('');
      setPredictionResult([]);
      setCurrentFramePrediction('');
      setResult(null);
      setInferenceResponse(null);
      return;
    }

    setFile(selected);
    const previewUrl = URL.createObjectURL(selected);
    setVideoPreviewUrl(previewUrl);
    setMessage(`✅ 已选择文件：${selected.name}（大小：${formatFileSize(selected.size)}）`);

    // 清空上一次结果
    setResult(null);
    setInferenceResponse(null);
    setPredictionResult([]);
    setCurrentFramePrediction('');
    setUploadProgress(0);
    setCurrentChunk(0);
    totalChunksRef.current = 0;
    uploadIdRef.current = '';
  };

  const formatFileSize = (bytes) => {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    if (bytes < 1024 * 1024 * 1024) return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
    return (bytes / (1024 * 1024 * 1024)).toFixed(1) + ' GB';
  };

  const formatDateTime = (dateStr) => {
    if (!dateStr) return '无';
    const date = new Date(dateStr);
    return date.toLocaleString('zh-CN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });
  };

  // ------------ 同名视频校验 ------------
  const checkDuplicateVideo = async () => {
    try {
      setMessage(`🔍 正在校验是否存在同名视频：${file.name}...`);
      const response = await fetch(
        `${REMOTE_API_URL}/check/video-exists?filename=${encodeURIComponent(file.name)}`
      );
      if (!response.ok) throw new Error('校验同名视频失败');

      const checkResult = await response.json();

      if (checkResult.exists) {
        setMessage('✅ 已存在同名视频，开始获取预测结果...');
        const inference = await callSpringBootInference(checkResult.video_path);

        if (inference) {
          setResult({ ...checkResult, ...inference });
        } else {
          setResult(checkResult);
        }

        fetchHistoryTasks();
        return true;
      }

      setMessage('🔍 未找到同名视频，开始分片上传...');
      return false;
    } catch (err) {
      setMessage(`⚠️ 校验同名视频失败：${err.message}，将继续上传`);
      return false;
    }
  };

  // ------------ 分片上传 ------------
  const initUpload = async () => {
    try {
      const response = await fetch(`${REMOTE_API_URL}/upload/init`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          filename: file.name,
          total_size: file.size,
          chunk_size: chunkSizeRef.current
        })
      });

      if (!response.ok) throw new Error('初始化上传失败');
      const data = await response.json();
      uploadIdRef.current = data.upload_id;
      totalChunksRef.current = data.total_chunks;
      setMessage(
        `✅ 初始化成功！共 ${totalChunksRef.current} 个分片，每个分片 ${formatFileSize(
          chunkSizeRef.current
        )}`
      );
      return true;
    } catch (err) {
      setMessage(`❌ 初始化失败：${err.message}`);
      return false;
    }
  };

  const uploadSingleChunk = async (chunkIndex) => {
    const start = chunkIndex * chunkSizeRef.current;
    const end = Math.min(start + chunkSizeRef.current, file.size);
    const chunkBlob = file.slice(start, end);

    const formData = new FormData();
    formData.append('file', chunkBlob);
    formData.append('upload_id', uploadIdRef.current);
    formData.append('chunk_index', chunkIndex);

    try {
      const response = await fetch(`${REMOTE_API_URL}/upload/chunk`, {
        method: 'POST',
        body: formData,
        signal: abortControllerRef.current?.signal
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({ detail: '未知错误' }));
        throw new Error(`分片 ${chunkIndex} 上传失败：${errData.detail}`);
      }

      const progress = Math.round(((chunkIndex + 1) / totalChunksRef.current) * 100);
      setUploadProgress(progress);
      setCurrentChunk(chunkIndex + 1);
      setMessage(
        `✅ 分片 ${chunkIndex + 1}/${totalChunksRef.current} 上传成功（${formatFileSize(
          chunkBlob.size
        )}）`
      );
      return true;
    } catch (err) {
      setMessage(`❌ 分片 ${chunkIndex} 上传失败：${err.message}`);
      return false;
    }
  };

  const uploadAllChunks = async () => {
    for (let i = 0; i < totalChunksRef.current; i++) {
      if (abortControllerRef.current?.signal.aborted) {
        setMessage('⚠️ 上传已取消');
        return false;
      }
      const success = await uploadSingleChunk(i);
      if (!success) return false;
    }
    return true;
  };

  // ------------ SpringBoot 预测接口 ------------
  const callSpringBootInference = async (videoPath) => {
    try {
      setIsInferencing(true);
      setMessage('🔄 正在调用后端接口进行视频分割和动作预测...');

      const formData = new FormData();
      formData.append('videoPath', videoPath);

      const response = await fetch(SPRING_BOOT_URL, {
        method: 'POST',
        body: formData,
        credentials: 'include'
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ message: '预测接口返回异常' }));
        throw new Error(errorData.message || `HTTP错误：${response.status}`);
      }

      const data = await response.json();
      setInferenceResponse(data);

      if (data.predictions) {
        const predictionsArray = JSON.parse(data.predictions);
        setPredictionResult(predictionsArray);
        setMessage('🎉 预测完成！已获取动作类别数组');
      } else {
        throw new Error('预测结果格式异常，未找到 predictions 字段');
      }

      return data;
    } catch (err) {
      setMessage(`❌ 预测失败：${err.message}`);
      setPredictionResult([]);
      setInferenceResponse(null);
      return null;
    } finally {
      setIsInferencing(false);
    }
  };

  // ------------ 合并完成 ------------
  const completeUpload = async () => {
    try {
      const response = await fetch(`${REMOTE_API_URL}/upload/complete`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ upload_id: uploadIdRef.current })
      });

      if (!response.ok) throw new Error('合并文件失败');
      const data = await response.json();

      setMessage(`✅ 上传成功！合并后的视频路径：${data.video_path}`);

      const inference = await callSpringBootInference(data.video_path);

      if (inference) {
        setResult({ ...data, ...inference });
      } else {
        setResult(data);
      }

      fetchHistoryTasks();
      return true;
    } catch (err) {
      setMessage(`❌ 合并失败：${err.message}`);
      return false;
    }
  };

  // ------------ 一键上传并预测 ------------
  const handleUpload = async () => {
    if (!file) {
      setMessage('❌ 请先选择视频文件！');
      return;
    }

    setIsProcessing(true);
    setInferenceResponse(null);
    abortControllerRef.current = new AbortController();

    try {
      const hasDuplicate = await checkDuplicateVideo();
      if (hasDuplicate) return;

      const initSuccess = await initUpload();
      if (!initSuccess) return;

      setIsUploading(true);
      const uploadSuccess = await uploadAllChunks();
      if (!uploadSuccess) return;

      await completeUpload();
    } catch (err) {
      setMessage(`❌ 上传失败：${err.message}`);
    } finally {
      setIsProcessing(false);
      setIsUploading(false);
    }
  };

  const handleCancel = () => {
    if (isUploading) {
      abortControllerRef.current?.abort();
      setMessage('⚠️ 正在取消上传...');
    }
  };

  const toggleTaskDetail = (taskId) => {
    setExpandedTaskId(expandedTaskId === taskId ? null : taskId);
  };

  // ------------ 视频播放时实时显示当前帧动作 ------------
  useEffect(() => {
    if (videoRef.current && predictionResult.length > 0) {
      const video = videoRef.current;
      const handleTimeUpdate = () => {
        const frameIndex = Math.floor(video.currentTime * 30); // 假设 30fps
        if (frameIndex >= 0 && frameIndex < predictionResult.length) {
          const label = predictionResult[frameIndex];
          const actionName = actionMapping[label] || `未知动作(${label})`;
          setCurrentFramePrediction(`当前帧动作：${actionName}`);
        }
      };
      video.addEventListener('timeupdate', handleTimeUpdate);
      return () => video.removeEventListener('timeupdate', handleTimeUpdate);
    }
  }, [predictionResult, videoPreviewUrl]);

  // ------------ 统计数据、时间条数据（用于底部可视化） ------------
  const totalFrames = predictionResult.length;

  // 统计每个动作总帧数 & 动作出现顺序
  const actionCounts = {};
  const actionOrder = [];
  predictionResult.forEach((label) => {
    actionCounts[label] = (actionCounts[label] || 0) + 1;
    if (!actionOrder.includes(label)) {
      actionOrder.push(label);
    }
  });
  const maxCount =
    Object.keys(actionCounts).length > 0
      ? Math.max(...Object.values(actionCounts))
      : 0;

  // 构建连续片段，用于彩色时间条（每一段都是连续相同动作）
  const actionSegments = [];
  if (totalFrames > 0) {
    let currentAction = predictionResult[0];
    let count = 1;
    for (let i = 1; i < totalFrames; i++) {
      const label = predictionResult[i];
      if (label === currentAction) {
        count++;
      } else {
        actionSegments.push({ code: currentAction, count });
        currentAction = label;
        count = 1;
      }
    }
    actionSegments.push({ code: currentAction, count });
  }

  // ------------ JSX 渲染 ------------
  return (
    <div style={containerStyle}>
      <style>{buttonStyles}</style>

      {/* 头部标题 */}
      <div style={headerStyle}>
        <h1 style={titleStyle}>📹 视频动作预测平台</h1>
        <p style={subtitleStyle}>分片上传 · 视频预览 · 动作统计可视化 · 历史记录</p>
      </div>

      {/* 上半部分：左上传/预览 + 右历史记录（等高） */}
      <div style={mainContentStyle}>
        {/* 左侧：上传 & 视频预览 */}
        <div style={uploadCardStyle}>
          <h2 style={cardTitleStyle}>上传视频并预测</h2>

          {/* 文件选择 */}
          <div style={fileSelectAreaStyle}>
            <input
              type="file"
              accept="video/mp4"
              onChange={handleFileSelect}
              style={fileInputStyle}
              id="video-upload"
              disabled={isProcessing}
            />
            <label htmlFor="video-upload" style={fileLabelStyle}>
              选择 MP4 视频
            </label>
          </div>

          {/* 视频预览 */}
          {videoPreviewUrl && (
            <div style={videoSectionStyle}>
              <div style={videoWrapperStyle}>
                <video
                  ref={videoRef}
                  src={videoPreviewUrl}
                  controls
                  muted
                  style={videoStyle}
                >
                  您的浏览器不支持 HTML5 视频播放
                </video>
              </div>
              <p style={previewHintStyle}>
                提示：预览仅使用本地临时文件，上传后后端才会进行预测。
              </p>
              {file && (
                <p style={selectedFileInfoStyle}>
                  ✅ 已选择文件：{file.name}（大小：{formatFileSize(file.size)}）
                </p>
              )}
              {currentFramePrediction && (
                <p style={framePredictionStyle}>{currentFramePrediction}</p>
              )}
            </div>
          )}

          {/* 消息提示 */}
          <div style={messageStyle}>{message}</div>

          {/* 上传进度条 */}
          {isUploading && (
            <div style={progressContainerStyle}>
              <div style={progressBarBgStyle}>
                <div style={{ ...progressBarFillStyle, width: `${uploadProgress}%` }}>
                  <span style={progressTextStyle}>{uploadProgress}%</span>
                </div>
              </div>
              <div style={progressDetailStyle}>
                分片进度: {currentChunk}/{totalChunksRef.current}，已上传:{' '}
                {formatFileSize(currentChunk * chunkSizeRef.current)}
              </div>
            </div>
          )}

          {/* 预测中 */}
          {isInferencing && (
            <div style={loadingStyle}>
              <div style={spinnerStyle} />
              <span style={loadingTextStyle}>正在进行视频分割和动作预测，请稍候...</span>
            </div>
          )}

          {/* 按钮 */}
          <div style={buttonGroupStyle}>
            <button
              className="primary-btn"
              onClick={handleUpload}
              disabled={!file || isProcessing}
            >
              {isProcessing ? '处理中...' : '一键上传并预测'}
            </button>
            <button
              className="cancel-btn"
              onClick={handleCancel}
              disabled={!isUploading}
            >
              取消上传
            </button>
          </div>
        </div>

        {/* 右侧：历史记录 */}
        <div style={historyCardStyle}>
          <div style={historyHeaderStyle}>
            <h2 style={cardTitleStyle}>历史任务记录</h2>
            <button
              className="refresh-btn"
              onClick={fetchHistoryTasks}
              disabled={isLoadingHistory}
            >
              {isLoadingHistory ? '加载中...' : '刷新'}
            </button>
          </div>

          <div style={historyListWrapperStyle}>
            {isLoadingHistory ? (
              <div style={historyLoadingStyle}>
                <div style={spinnerStyle} />
                <span> 正在加载历史记录...</span>
              </div>
            ) : historyTasks.length === 0 ? (
              <div style={emptyHistoryStyle}>
                <p>暂无历史任务记录</p>
                <p style={emptyHintStyle}>上传视频并预测后，将在这里显示历史记录</p>
              </div>
            ) : (
              <div style={historyListStyle}>
                {historyTasks.map((task) => {
                  let taskPredictions = [];
                  try {
                    taskPredictions =
                      task.predictions && task.predictions.startsWith('[')
                        ? JSON.parse(task.predictions)
                        : task.predictions
                        ? [task.predictions]
                        : [];
                  } catch (e) {
                    taskPredictions = [task.predictions || '未知'];
                  }

                  return (
                    <div
                      key={task.id}
                      style={historyItemStyle}
                      onClick={() => toggleTaskDetail(task.id)}
                    >
                      <div style={historyItemHeaderStyle}>
                        <div style={historyItemTitleStyle}>
                          <span
                            style={
                              task.status === 'SUCCESS' ? successTagStyle : errorTagStyle
                            }
                          >
                            {task.status === 'SUCCESS' ? '成功' : '失败'}
                          </span>
                          <span style={filenameStyle}>{task.videoName}</span>
                        </div>
                        <div style={historyItemMetaStyle}>
                          <span style={timeStyle}>{formatDateTime(task.createTime)}</span>
                          <span style={expandIconStyle}>
                            {expandedTaskId === task.id ? '▼' : '►'}
                          </span>
                        </div>
                      </div>

                      {expandedTaskId === task.id && (
                        <div style={historyItemDetailStyle}>
                          <div style={detailRowStyle}>
                            <span style={detailLabelStyle}>任务 ID：</span>
                            <span style={detailValueStyle}>{task.id}</span>
                          </div>
                          <div style={detailRowStyle}>
                            <span style={detailLabelStyle}>视频路径：</span>
                            <span style={detailValueStyle}>
                              {task.videoPath || '无'}
                            </span>
                          </div>
                          <div style={detailRowStyle}>
                            <span style={detailLabelStyle}>特征文件路径：</span>
                            <span style={detailValueStyle}>{task.npyPath || '无'}</span>
                          </div>
                          <div style={detailRowStyle}>
                            <span style={detailLabelStyle}>预测结果：</span>
                            <div style={predictionArrayStyle}>
                              {taskPredictions.map((val, idx) => {
                                const text =
                                  typeof val === 'number'
                                    ? actionMapping[val] || `未知动作(${val})`
                                    : String(val);
                                return (
                                  <span key={idx} style={predictionItemStyle}>
                                    {text}
                                  </span>
                                );
                              })}
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 下半部分：动作统计 + 时间条 + 图例 */}
      {predictionResult.length > 0 && (
        <div style={statsSectionStyle}>
          {/* 左侧：柱状图 + 时间条 */}
          <div style={statsLeftColStyle}>
            {/* 柱状图 */}
            <div style={barChartContainerStyle}>
              <h3 style={statsTitleStyle}>动作帧数统计</h3>
              <div style={barChartInnerStyle}>
                {actionOrder.map((label) => {
                  const count = actionCounts[label] || 0;
                  const height =
                    maxCount > 0 ? Math.max(6, (count / maxCount) * 120) : 0; // 至少一点高度
                  const color = actionColors[label] || '#718096';
                  const actionName = actionMapping[label] || `动作 ${label}`;
                  const percent = ((count / totalFrames) * 100).toFixed(1);

                  return (
                    <div key={label} style={barItemStyle}>
                      <div
                        style={{
                          ...barStyle,
                          height: `${height}px`,
                          backgroundColor: color
                        }}
                        title={`${actionName}：${count} 帧（${percent}%）`}
                      />
                      <div style={barLabelStyle}>{label}</div>
                      <div style={barCountStyle}>{count}</div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 彩色时间条 */}
            <div style={timelineContainerStyle}>
              <h3 style={statsTitleStyle}>动作时间条</h3>
              <div style={timelineStripOuterStyle}>
                <div style={timelineStripInnerStyle}>
                  {actionSegments.map((seg, idx) => {
                    const widthPercent =
                      (seg.count / totalFrames) * 100;
                    const color = actionColors[seg.code] || '#cbd5e0';
                    return (
                      <div
                        key={idx}
                        style={{
                          ...timelineSegmentStyle,
                          width: `${widthPercent}%`,
                          backgroundColor: color
                        }}
                        title={`动作 ${seg.code}：${seg.count} 帧`}
                      />
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* 右侧：图例 */}
          <div style={statsRightColStyle}>
            <h3 style={statsTitleStyle}>图例（按出现顺序）</h3>
            <div style={legendListStyle}>
              {actionOrder.map((label) => {
                const color = actionColors[label] || '#718096';
                const name = actionMapping[label] || `动作 ${label}`;
                const count = actionCounts[label] || 0;
                const percent = ((count / totalFrames) * 100).toFixed(1);
                return (
                  <div key={label} style={legendItemStyle}>
                    <span
                      style={{
                        ...legendColorBoxStyle,
                        backgroundColor: color
                      }}
                    />
                    <div style={legendTextWrapperStyle}>
                      <div style={legendActionNameStyle}>
                        [{label}] {name}
                      </div>
                      <div style={legendMetaStyle}>
                        {count} 帧 · {percent}%
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* 页脚 */}
      <div style={footerStyle}>
        <p>
          © 2025 视频动作预测平台 | 分片大小：5MB | 支持格式：MP4 | 动作统计 &
          时间条可视化
        </p>
      </div>
    </div>
  );
};

/* ================= 样式定义 ================= */

const containerStyle = {
  maxWidth: '1200px',
  margin: '0 auto',
  padding: '24px 16px',
  fontFamily: '"Segoe UI", -apple-system, BlinkMacSystemFont, "Helvetica Neue", Arial',
  color: '#2d3748',
  backgroundColor: '#f7fafc',
  minHeight: '100vh'
};

const headerStyle = {
  textAlign: 'center',
  marginBottom: '24px'
};

const titleStyle = {
  fontSize: '26px',
  margin: 0,
  fontWeight: 600
};

const subtitleStyle = {
  marginTop: '8px',
  fontSize: '14px',
  color: '#718096'
};

// 上半部分左右布局
const mainContentStyle = {
  display: 'flex',
  alignItems: 'stretch',
  gap: '24px',
  marginBottom: '24px'
};

const uploadCardStyle = {
  flex: '1 1 0',
  backgroundColor: '#fff',
  borderRadius: '16px',
  padding: '20px',
  boxShadow: '0 4px 12px rgba(0, 0, 0, 0.06)',
  boxSizing: 'border-box',
  display: 'flex',
  flexDirection: 'column'
};

const historyCardStyle = {
  flex: '1 1 0',
  backgroundColor: '#fff',
  borderRadius: '16px',
  padding: '20px',
  boxShadow: '0 4px 12px rgba(0, 0, 0, 0.06)',
  boxSizing: 'border-box',
  display: 'flex',
  flexDirection: 'column'
};

const cardTitleStyle = {
  fontSize: '18px',
  fontWeight: 600,
  margin: 0,
  marginBottom: '16px'
};

// 文件选择
const fileSelectAreaStyle = {
  marginBottom: '12px'
};

const fileInputStyle = {
  display: 'none'
};

const fileLabelStyle = {
  display: 'inline-block',
  padding: '8px 16px',
  backgroundColor: '#3182ce',
  color: '#fff',
  borderRadius: '4px',
  fontSize: '14px',
  cursor: 'pointer'
};

// 视频预览
const videoSectionStyle = {
  marginBottom: '16px'
};

const videoWrapperStyle = {
  width: '100%',
  maxWidth: '720px',
  margin: '0 auto',
  backgroundColor: '#000',
  borderRadius: '8px',
  overflow: 'hidden'
};

const videoStyle = {
  width: '100%',
  display: 'block'
};

const previewHintStyle = {
  marginTop: '8px',
  fontSize: '12px',
  color: '#718096'
};

const selectedFileInfoStyle = {
  marginTop: '6px',
  fontSize: '13px',
  color: '#2d3748'
};

const framePredictionStyle = {
  marginTop: '6px',
  fontSize: '13px',
  color: '#2b6cb0'
};

// 消息提示
const messageStyle = {
  minHeight: '32px',
  fontSize: '14px',
  color: '#4a5568',
  padding: '8px 10px',
  backgroundColor: '#edf2f7',
  borderRadius: '6px',
  marginTop: '8px',
  marginBottom: '12px'
};

// 进度条
const progressContainerStyle = {
  marginBottom: '12px'
};

const progressBarBgStyle = {
  height: '10px',
  backgroundColor: '#e2e8f0',
  borderRadius: '6px',
  overflow: 'hidden',
  position: 'relative'
};

const progressBarFillStyle = {
  height: '100%',
  backgroundColor: '#48bb78',
  borderRadius: '6px',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'flex-end',
  transition: 'width 0.25s ease'
};

const progressTextStyle = {
  fontSize: '11px',
  color: '#fff',
  paddingRight: '6px'
};

const progressDetailStyle = {
  marginTop: '4px',
  fontSize: '12px',
  color: '#718096'
};

// 加载状态
const loadingStyle = {
  display: 'flex',
  alignItems: 'center',
  padding: '10px 12px',
  backgroundColor: '#ebf8ff',
  borderRadius: '8px',
  marginBottom: '12px'
};

const spinnerStyle = {
  width: '18px',
  height: '18px',
  border: '2px solid rgba(49, 130, 206, 0.3)',
  borderTop: '2px solid #3182ce',
  borderRadius: '50%',
  animation: 'spin 1s linear infinite',
  marginRight: '8px'
};

const loadingTextStyle = {
  fontSize: '13px',
  color: '#2b6cb0'
};

// 按钮组
const buttonGroupStyle = {
  display: 'flex',
  gap: '10px',
  marginTop: '8px'
};

// 历史记录
const historyHeaderStyle = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  marginBottom: '12px'
};

const historyListWrapperStyle = {
  flex: 1,
  overflowY: 'auto'
};

const historyLoadingStyle = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  height: '100%',
  color: '#718096',
  fontSize: '13px'
};

const emptyHistoryStyle = {
  textAlign: 'center',
  color: '#718096',
  padding: '32px 8px'
};

const emptyHintStyle = {
  fontSize: '12px',
  marginTop: '8px',
  color: '#a0aec0'
};

const historyListStyle = {
  display: 'flex',
  flexDirection: 'column',
  gap: '8px'
};

const historyItemStyle = {
  padding: '10px 12px',
  backgroundColor: '#f7fafc',
  borderRadius: '8px',
  cursor: 'pointer'
};

const historyItemHeaderStyle = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center'
};

const historyItemTitleStyle = {
  display: 'flex',
  alignItems: 'center',
  gap: '6px'
};

const successTagStyle = {
  padding: '2px 6px',
  borderRadius: '10px',
  fontSize: '11px',
  backgroundColor: 'rgba(72, 187, 120, 0.1)',
  color: '#2f855a'
};

const errorTagStyle = {
  padding: '2px 6px',
  borderRadius: '10px',
  fontSize: '11px',
  backgroundColor: 'rgba(229, 62, 62, 0.1)',
  color: '#c53030'
};

const filenameStyle = {
  fontSize: '13px',
  color: '#2d3748'
};

const historyItemMetaStyle = {
  display: 'flex',
  alignItems: 'center',
  gap: '6px'
};

const timeStyle = {
  fontSize: '11px',
  color: '#a0aec0'
};

const expandIconStyle = {
  fontSize: '11px',
  color: '#3182ce'
};

const historyItemDetailStyle = {
  marginTop: '8px',
  borderTop: '1px solid #e2e8f0',
  paddingTop: '8px'
};

const detailRowStyle = {
  marginBottom: '6px'
};

const detailLabelStyle = {
  fontSize: '12px',
  color: '#718096'
};

const detailValueStyle = {
  fontSize: '12px',
  color: '#2d3748',
  wordBreak: 'break-all'
};

const predictionArrayStyle = {
  display: 'flex',
  flexWrap: 'wrap',
  gap: '6px',
  marginTop: '4px'
};

const predictionItemStyle = {
  padding: '3px 8px',
  borderRadius: '10px',
  backgroundColor: '#edf2f7',
  fontSize: '11px',
  color: '#2d3748'
};

// ===== 底部统计 & 时间条 & 图例 =====

const statsSectionStyle = {
  backgroundColor: '#fff',
  borderRadius: '16px',
  padding: '20px',
  boxShadow: '0 4px 12px rgba(0, 0, 0, 0.06)',
  boxSizing: 'border-box',
  display: 'flex',
  gap: '20px',
  marginBottom: '24px'
};

const statsLeftColStyle = {
  flex: '3 1 0',
  display: 'flex',
  flexDirection: 'column',
  gap: '16px'
};

const statsRightColStyle = {
  flex: '2 1 0',
  borderLeft: '1px solid #e2e8f0',
  paddingLeft: '16px',
  display: 'flex',
  flexDirection: 'column'
};

const statsTitleStyle = {
  fontSize: '15px',
  fontWeight: 600,
  margin: '0 0 8px 0'
};

// 柱状图
const barChartContainerStyle = {
  padding: '10px 12px',
  backgroundColor: '#f7fafc',
  borderRadius: '10px',
  border: '1px solid #e2e8f0'
};

const barChartInnerStyle = {
  display: 'flex',
  alignItems: 'flex-end',
  gap: '10px',
  height: '170px',
  overflowX: 'auto',
  paddingBottom: '4px'
};

const barItemStyle = {
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  minWidth: '32px'
};

const barStyle = {
  width: '18px',
  borderRadius: '4px 4px 0 0',
  backgroundColor: '#3182ce',
  transition: 'height 0.2s ease'
};

const barLabelStyle = {
  marginTop: '6px',
  fontSize: '11px',
  color: '#4a5568'
};

const barCountStyle = {
  fontSize: '11px',
  color: '#a0aec0'
};

// 彩色时间条
const timelineContainerStyle = {
  padding: '10px 12px',
  backgroundColor: '#f7fafc',
  borderRadius: '10px',
  border: '1px solid #e2e8f0'
};

const timelineStripOuterStyle = {
  height: '32px',
  borderRadius: '6px',
  overflow: 'hidden',
  border: '1px solid #e2e8f0',
  backgroundColor: '#edf2f7'
};

const timelineStripInnerStyle = {
  display: 'flex',
  height: '100%'
};

const timelineSegmentStyle = {
  height: '100%'
};

// 图例
const legendListStyle = {
  flex: 1,
  overflowY: 'auto',
  paddingTop: '4px'
};

const legendItemStyle = {
  display: 'flex',
  alignItems: 'center',
  gap: '8px',
  padding: '6px 4px',
  borderRadius: '6px',
  transition: 'background-color 0.15s ease'
};

const legendColorBoxStyle = {
  width: '16px',
  height: '16px',
  borderRadius: '4px',
  border: '1px solid rgba(0,0,0,0.08)'
};

const legendTextWrapperStyle = {
  display: 'flex',
  flexDirection: 'column'
};

const legendActionNameStyle = {
  fontSize: '13px',
  color: '#2d3748'
};

const legendMetaStyle = {
  fontSize: '11px',
  color: '#a0aec0'
};

// 页脚
const footerStyle = {
  textAlign: 'center',
  fontSize: '12px',
  color: '#a0aec0',
  marginTop: '8px'
};

export default VideoUpload;
