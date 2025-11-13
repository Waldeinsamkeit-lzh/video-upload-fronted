import React, { useState, useRef, useEffect } from 'react';

const VideoUpload = () => {
  // 核心状态管理
  const [file, setFile] = useState(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [result, setResult] = useState(null);                    // FastAPI 上传/合并结果
  const [message, setMessage] = useState('');
  const [uploadProgress, setUploadProgress] = useState(0);
  const [currentChunk, setCurrentChunk] = useState(0);
  const [isInferencing, setIsInferencing] = useState(false);

  // 视频预览与预测结果状态
  const [videoPreviewUrl, setVideoPreviewUrl] = useState('');
  const [predictionResult, setPredictionResult] = useState([]);  // 纯预测数组（已解析）
  const videoRef = useRef(null);
  const [currentFramePrediction, setCurrentFramePrediction] = useState('');

  // 🔥 新增：保存 SpringBoot 预测接口原始响应
  const [inferenceResponse, setInferenceResponse] = useState(null);

  // 历史记录相关状态
  const [historyTasks, setHistoryTasks] = useState([]);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);
  const [expandedTaskId, setExpandedTaskId] = useState(null);

  // 上传相关引用
  const totalChunksRef = useRef(0);
  const uploadIdRef = useRef('');
  const chunkSizeRef = useRef(5 * 1024 * 1024); // 5MB
  const abortControllerRef = useRef(null);

  // 服务地址配置
  const REMOTE_API_URL = 'http://120.55.94.127:8001';
  const SPRING_BOOT_URL = 'http://localhost:8080/api/v1/video-tasks/upload-video';
  const SPRING_BOOT_HISTORY_URL = 'http://localhost:8080/api/v1/video-tasks/history';

  // --------------------------
  // 动作映射/颜色
  // --------------------------
  const actionMapping = {
    0: "background",
    1: "Remove the junction box",
    2: "Remove the spring assembly to brake the arm",
    3: "Remove the top block and core assembly",
    4: "Maintain the core assembly and the brake cavity",
    5: "Assemble the core and top block",
    6: "Install the brake body back",
    7: "Install the spring assembly and brake arm",
    8: "Install junction box",
    9: "Call confirmed no one",
    10: "Run the car to the top floor",
    11: "Switch to emergency brake",
    12: "power outage",
    13: "Confirm that the core moves flexibly",
    14: "Fasten the core",
    15: "Loosen the locking bolt",
    16: "Fasten the locking bolt",
    17: "Remove the brake",
    18: "Install brake",
    19: "Replace the holding brake"
  };

  const actionColors = {
    0: "#f0f0f0",
    1: "#4299e1",
    2: "#38a169",
    3: "#ed8936",
    4: "#805ad5",
    5: "#d53e4f",
    6: "#f6ad55",
    7: "#9f7aea",
    8: "#3182ce",
    9: "#48bb78",
    10: "#e53e3e",
    11: "#ed9934",
    12: "#6b46c1",
    13: "#9f5536",
    14: "#2c7a7b",
    15: "#c05621",
    16: "#087e8b",
    17: "#d97706",
    18: "#92400e",
    19: "#1a5fb4"
  };

  // --------------------------
  // 页面里用到的一些按钮基础样式
  // --------------------------
  const buttonStyles = `
    .primary-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      padding: 14px 28px;
      background-color: #4299e1;
      color: white;
      border: none;
      border-radius: 12px;
      cursor: pointer;
      transition: all 0.3s ease;
      font-size: 16px;
      font-weight: 500;
      box-shadow: 0 4px 12px rgba(66, 153, 225, 0.2);
    }
    .primary-btn:disabled {
      background-color: #a0aec0;
      cursor: not-allowed;
      box-shadow: none;
      transform: none;
    }
    .primary-btn:not(:disabled):hover {
      background-color: #3182ce;
      transform: translateY(-2px);
      box-shadow: 0 6px 16px rgba(66, 153, 225, 0.25);
    }

    .cancel-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      padding: 14px 28px;
      background-color: #f5f5f5;
      color: #4a5568;
      border: none;
      border-radius: 12px;
      cursor: pointer;
      transition: all 0.3s ease;
      font-size: 16px;
      font-weight: 500;
    }
    .cancel-btn:disabled {
      background-color: #fafafa;
      color: #a0aec0;
      cursor: not-allowed;
    }
    .cancel-btn:not(:disabled):hover {
      background-color: #e5e5e5;
      transform: translateY(-2px);
    }

    .refresh-btn {
      display: inline-flex;
      align-items: center;
      padding: 8px 16px;
      background-color: #f7fafc;
      color: #4299e1;
      border: none;
      border-radius: 8px;
      cursor: pointer;
      transition: background-color 0.3s ease;
      font-size: 14px;
    }
    .refresh-btn:disabled {
      color: #a0aec0;
      cursor: not-allowed;
    }
    .refresh-btn:not(:disabled):hover {
      background-color: #e8f4f8;
    }

    .prediction-tag {
      display: inline-block;
      padding: 4px 8px;
      border-radius: 4px;
      font-size: 12px;
      font-weight: 500;
      margin-right: 8px;
      margin-bottom: 8px;
    }

    @keyframes spin {
      0% { transform: rotate(0deg); }
      100% { transform: rotate(360deg); }
    }
  `;

  // --------------------------
  // 历史记录
  // --------------------------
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
  }, []);

  // --------------------------
  // 文件选择
  // --------------------------
  const handleFileSelect = (e) => {
    const selected = e.target.files[0];
    if (selected) {
      if (selected.type === 'video/mp4') {
        setFile(selected);
        const previewUrl = URL.createObjectURL(selected);
        setVideoPreviewUrl(previewUrl);
        setMessage(`✅ 已选择文件：${selected.name}（大小：${formatFileSize(selected.size)}）`);

        // 清空之前一次的上传/预测结果
        setResult(null);
        setPredictionResult([]);
        setCurrentFramePrediction('');
        setUploadProgress(0);
        setCurrentChunk(0);
        totalChunksRef.current = 0;
        uploadIdRef.current = '';
        setInferenceResponse(null);
      } else {
        setMessage('❌ 请选择MP4格式的视频文件！');
        setFile(null);
        setVideoPreviewUrl('');
        setPredictionResult([]);
        setCurrentFramePrediction('');
        setResult(null);
        setInferenceResponse(null);
      }
    }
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

  // --------------------------
  // 同名视频校验
  // --------------------------
  const checkDuplicateVideo = async () => {
    try {
      setMessage(`🔍 正在校验是否存在同名视频：${file.name}...`);
      const response = await fetch(`${REMOTE_API_URL}/check/video-exists?filename=${encodeURIComponent(file.name)}`);
      if (!response.ok) throw new Error('校验同名视频失败');

      const checkResult = await response.json();

      if (checkResult.exists) {
        setMessage(`✅ 已存在同名视频，开始获取预测结果...`);

        // 调 SpringBoot 做预测
        const inference = await callSpringBootInference(checkResult.video_path);

        // 合并两个结果显示（可选；你也可以各自显示）
        if (inference) {
          setResult({ ...checkResult, ...inference });
        } else {
          setResult(checkResult);
        }

        fetchHistoryTasks();
        return true;
      }
      setMessage(`🔍 未找到同名视频，开始分片上传...`);
      return false;
    } catch (err) {
      setMessage(`⚠️ 校验同名视频失败：${err.message}，将继续上传`);
      return false;
    }
  };

  // --------------------------
  // 分片上传
  // --------------------------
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
      setMessage(`✅ 初始化成功！共${totalChunksRef.current}个分片，每个分片${formatFileSize(chunkSizeRef.current)}`);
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
        throw new Error(`分片${chunkIndex}上传失败：${errData.detail}`);
      }

      const progress = Math.round(((chunkIndex + 1) / totalChunksRef.current) * 100);
      setUploadProgress(progress);
      setCurrentChunk(chunkIndex + 1);
      setMessage(`✅ 分片${chunkIndex + 1}/${totalChunksRef.current}上传成功（${formatFileSize(chunkBlob.size)}）`);
      return true;
    } catch (err) {
      setMessage(`❌ 分片${chunkIndex}上传失败：${err.message}`);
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

  // --------------------------
  // 调用 SpringBoot 预测接口
  // --------------------------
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

      const result = await response.json();     // 完整 JSON（和 Postman 一样）

      // 🔥 保存原始响应到 state，用于前端展示
      setInferenceResponse(result);

      // 解析 predictions 字段用于时间轴/统计
      if (result.predictions) {
        const predictionsArray = JSON.parse(result.predictions);
        setPredictionResult(predictionsArray);
        setMessage('🎉 预测完成！已获取动作类别数组');
      } else {
        throw new Error('预测结果格式异常，未找到predictions字段');
      }

      return result;
    } catch (err) {
      setMessage(`❌ 预测失败：${err.message}`);
      setPredictionResult([]);
      setInferenceResponse(null);
      return null;
    } finally {
      setIsInferencing(false);
    }
  };

  // --------------------------
  // 合并完成
  // --------------------------
  const completeUpload = async () => {
    try {
      const response = await fetch(`${REMOTE_API_URL}/upload/complete`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ upload_id: uploadIdRef.current })
      });

      if (!response.ok) throw new Error('合并文件失败');
      const data = await response.json(); // FastAPI 返回

      setMessage(`✅ 上传成功！合并后的视频路径：${data.video_path}`);

      // 上传完成后调用 SpringBoot 做预测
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

  // --------------------------
  // 一键上传并预测
  // --------------------------
  const handleUpload = async () => {
    if (!file) {
      setMessage('❌ 请先选择视频文件！');
      return;
    }

    setIsProcessing(true);
    setInferenceResponse(null);   // 清空旧预测响应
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

  // --------------------------
  // 视频播放时实时显示当前帧动作
  // --------------------------
  useEffect(() => {
    if (videoRef.current && predictionResult.length > 0) {
      const video = videoRef.current;
      const handleTimeUpdate = () => {
        const frameIndex = Math.floor(video.currentTime / (1 / 30)); // 30fps
        if (frameIndex >= 0 && frameIndex < predictionResult.length) {
          const actionName = actionMapping[predictionResult[frameIndex]] || `未知动作(${predictionResult[frameIndex]})`;
          setCurrentFramePrediction(`当前帧动作：${actionName}`);
        }
      };
      video.addEventListener('timeupdate', handleTimeUpdate);
      return () => video.removeEventListener('timeupdate', handleTimeUpdate);
    }
  }, [predictionResult, videoPreviewUrl]);

  // --------------------------
  // 时间轴渲染
  // --------------------------
  const renderTimeline = () => {
    if (predictionResult.length === 0) return null;

    const mergedActions = [];
    let currentAction = predictionResult[0];
    let count = 1;

    for (let i = 1; i < predictionResult.length; i++) {
      if (predictionResult[i] === currentAction) {
        count++;
      } else {
        mergedActions.push({ code: currentAction, count });
        currentAction = predictionResult[i];
        count = 1;
      }
    }
    mergedActions.push({ code: currentAction, count });

    const timelineItems = mergedActions.map((item, index) => {
      const actionName = actionMapping[item.code] || `未知动作(${item.code})`;
      const color = actionColors[item.code] || '#cccccc';
      const widthPercent = ((item.count / predictionResult.length) * 100).toFixed(2);

      return (
        <div
          key={index}
          style={{
            width: `${widthPercent}%`,
            display: 'flex',
            alignItems: 'center',
            height: '36px',
            backgroundColor: color,
            color: 'white',
            fontSize: '12px',
            padding: '0 12px',
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            borderRight: '1px solid rgba(255,255,255,0.3)'
          }}
          title={actionName}
        >
          {actionName}（{item.count}帧）
        </div>
      );
    });

    return (
      <div style={timelineContainerStyle}>
        <h4 style={timelineTitleStyle}>动作时间轴</h4>
        <div style={timelineWrapStyle}>{timelineItems}</div>
        <p style={timelineHintStyle}>
          提示：时间轴宽度对应动作持续帧数占比，鼠标悬浮查看完整动作名称
        </p>
      </div>
    );
  };

  // --------------------------
  // JSX 渲染
  // --------------------------
  return (
    <div style={containerStyle}>
      <style>{buttonStyles}</style>

      {/* 头部 */}
      <div style={headerStyle}>
        <h1 style={titleStyle}>📹 视频动作预测平台</h1>
        <p style={subtitleStyle}>支持大视频分片上传、实时预览、动作预测及历史记录查询</p>
      </div>

      {/* 主体 */}
      <div style={mainContentStyle}>
        {/* 左侧：上传 & 预测 */}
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
              <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" fill="currentColor" viewBox="0 0 16 16" style={{ marginRight: '8px' }}>
                <path d="M8 1a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2 2 2 0 0 1-2-2V3a2 2 0 0 1 2-2zM6 8a1 1 0 0 0 0 2h4a1 1 0 1 0 0-2H6z"/>
                <path d="M.5 13a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2H3a2 2 0 0 0-2 2v6zM1 7v6a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V7a1 1 0 0 0-1-1H2a1 1 0 0 0-1 1z"/>
              </svg>
              选择MP4视频文件
            </label>
          </div>

          {/* 视频预览 & 动作预测 */}
          {videoPreviewUrl && (
            <div style={videoPreviewContainerStyle}>
              <h3 style={previewTitleStyle}>🎬 视频预览 & 动作预测</h3>
              <div style={videoWrapperStyle}>
                <video
                  ref={videoRef}
                  src={videoPreviewUrl}
                  controls
                  autoPlay
                  muted
                  playsInline
                  style={videoStyle}
                >
                  您的浏览器不支持HTML5视频播放，请升级浏览器
                </video>
              </div>
              <p style={previewHintStyle}>
                提示：预览视频为本地临时文件，未上传至服务器；
                {result?.video_path ? '已加载服务器同名视频的预测结果' : '上传后将自动加载预测结果'}
              </p>

              {currentFramePrediction && (
                <p style={framePredictionStyle}>{currentFramePrediction}</p>
              )}

              {predictionResult.length > 0 && (
                <div style={predictionStatsStyle}>
                  <h4 style={statsTitleStyle}>动作类别统计</h4>
                  <div style={tagContainerStyle}>
                    {[...new Set(predictionResult)].map((label) => {
                      const count = predictionResult.filter(item => item === label).length;
                      const percent = ((count / predictionResult.length) * 100).toFixed(1);
                      const actionName = actionMapping[label] || `类别${label}`;
                      return (
                        <span
                          key={label}
                          className="prediction-tag"
                          style={{
                            backgroundColor: `${actionColors[label]}33`,
                            color: actionColors[label] || '#4a5568'
                          }}
                        >
                          {actionName}：{count}帧（{percent}%）
                        </span>
                      );
                    })}
                  </div>
                  {renderTimeline()}
                </div>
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
                分片进度: {currentChunk}/{totalChunksRef.current} | 已上传: {formatFileSize(currentChunk * chunkSizeRef.current)}
              </div>
            </div>
          )}

          {/* 预测中 */}
          {isInferencing && (
            <div style={loadingStyle}>
              <div style={spinnerStyle}></div>
              <span style={loadingTextStyle}>正在进行视频分割和动作预测，请稍候...</span>
            </div>
          )}

          {/* 上传结果（FastAPI） */}
          {result && (
            <div style={uploadResultContainerStyle}>
              <h3 style={uploadResultTitleStyle}>📦 上传完成，服务器返回数据</h3>
              <pre style={uploadResultPreStyle}>
{JSON.stringify(result, null, 2)}
              </pre>
            </div>
          )}

          {/* 🔥 预测接口原始响应（SpringBoot） */}
          {inferenceResponse && (
            <div style={uploadResultContainerStyle}>
              <h3 style={uploadResultTitleStyle}>🎯 预测接口返回数据</h3>
              <pre style={uploadResultPreStyle}>
{JSON.stringify(inferenceResponse, null, 2)}
              </pre>
            </div>
          )}

          {/* 操作按钮 */}
          <div style={buttonGroupStyle}>
            <button
              className="primary-btn"
              onClick={handleUpload}
              disabled={!file || isProcessing}
            >
              {isProcessing ? (
                <>
                  <div style={smallSpinnerStyle}></div>
                  处理中...
                </>
              ) : (
                <>
                  <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" fill="currentColor" viewBox="0 0 16 16" style={{ marginRight: '6px' }}>
                    <path d="M.5 9.9a.5.5 0 0 1 .5.5v2.5a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-2.5a.5.5 0 0 1 1 0v2.5a2 2 0 0 1-2 2H2a2 2 0 0 1-2-2v-2.5a.5.5 0 0 1 .5-.5z"/>
                    <path d="M7.646 11.854a.5.5 0 0 0 .708 0l3-3a.5.5 0 0 0-.708-.708L8.5 10.293V1.5a.5.5 0 0 0-1 0v8.793L5.354 8.146a.5.5 0 1 0-.708.708l3 3z"/>
                  </svg>
                  一键上传并预测
                </>
              )}
            </button>

            <button
              className="cancel-btn"
              onClick={handleCancel}
              disabled={!isUploading}
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" fill="currentColor" viewBox="0 0 16 16" style={{ marginRight: '6px' }}>
                <path d="M4.646 4.646a.5.5 0 0 1 .708 0L8 7.293l2.646-2.647a.5.5 0 0 1 .708.708L8.707 8l2.647 2.646a.5.5 0 0 1-.708.708L8 8.707l-2.646 2.647a.5.5 0 0 1-.708-.708L7.293 8 4.646 5.354a.5.5 0 0 1 0-.708z"/>
              </svg>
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
              {isLoadingHistory ? (
                <>
                  <div style={tinySpinnerStyle}></div>
                  加载中...
                </>
              ) : (
                <>
                  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" viewBox="0 0 16 16" style={{ marginRight: '4px' }}>
                    <path d="M8 3a5 5 0 0 0-3.875 8.542.5.5 0 0 1-.928-.376A6 6 0 1 1 14 8a.5.5 0 0 1-1.001 0 5 5 0 1 0-10 0 .5.5 0 0 1 1.001 0 4 4 0 1 1 8 0z"/>
                    <path d="M8 4.466V.534a.25.25 0 0 1 .41-.192l2.36 1.966c.12.1.12.284 0 .384l-2.36 1.966A.25.25 0 0 1 8 4.466z"/>
                  </svg>
                  刷新
                </>
              )}
            </button>
          </div>

          {isLoadingHistory ? (
            <div style={historyLoadingStyle}>
              <div style={spinnerStyle}></div>
              <span>正在加载历史记录...</span>
            </div>
          ) : historyTasks.length === 0 ? (
            <div style={emptyHistoryStyle}>
              <svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" fill="#ccc" viewBox="0 0 16 16" style={{ marginBottom: '16px' }}>
                <path d="M14 1a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H2a2 2 0 0 1-2-2V3a2 2 0 0 1 2-2h12zM2 0a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V3a2 2 0 0 0-2-2H2z"/>
                <path d="M1 4v10c0 1.1.9 2 2 2h10a2 2 0 0 0 2-2V4H1z"/>
              </svg>
              <p>暂无历史任务记录</p>
              <p style={emptyHintStyle}>上传视频并预测后，将在这里显示历史记录</p>
            </div>
          ) : (
            <div style={historyListStyle}>
              {historyTasks.map((task) => {
                let taskPredictions = [];
                try {
                  taskPredictions = task.predictions && task.predictions.startsWith('[')
                    ? JSON.parse(task.predictions)
                    : task.predictions ? [task.predictions] : [];
                } catch (e) {
                  taskPredictions = [task.predictions || '未知'];
                }

                return (
                  <div key={task.id} style={historyItemStyle}>
                    <div style={historyItemHeaderStyle} onClick={() => toggleTaskDetail(task.id)}>
                      <div style={historyItemTitleStyle}>
                        <span style={task.status === 'SUCCESS' ? successTagStyle : errorTagStyle}>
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
                          <span style={detailLabelStyle}>任务ID：</span>
                          <span style={detailValueStyle}>{task.id}</span>
                        </div>
                        <div style={detailRowStyle}>
                          <span style={detailLabelStyle}>视频路径：</span>
                          <span style={detailValueStyle}>{task.videoPath || '无'}</span>
                        </div>
                        <div style={detailRowStyle}>
                          <span style={detailLabelStyle}>特征文件路径：</span>
                          <span style={detailValueStyle}>{task.npyPath || '无'}</span>
                        </div>
                        <div style={detailRowStyle}>
                          <span style={detailLabelStyle}>预测结果：</span>
                          <div style={predictionArrayStyle}>
                            {taskPredictions.map((val, idx) => {
                              const actionName = actionMapping[val] || `未知动作(${val})`;
                              return (
                                <span key={idx} style={predictionItemStyle}>
                                  {actionName}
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

      {/* 页脚 */}
      <div style={footerStyle}>
        <p>© 2025 视频动作预测平台 | 分片大小：5MB | 支持格式：MP4 | 实时动作预测 | 动作时间轴可视化</p>
      </div>
    </div>
  );
};

// --------------------------
// 样式定义
// --------------------------
const containerStyle = {
  maxWidth: '1200px',
  margin: '0 auto',
  padding: '24px 16px',
  fontFamily: '"Inter", "Helvetica Neue", Arial, sans-serif',
  color: '#333',
  backgroundColor: '#f5f7fa',
  minHeight: '100vh'
};

const headerStyle = {
  textAlign: 'center',
  marginBottom: '32px',
  padding: '32px 0',
  backgroundColor: '#fff',
  borderRadius: '16px',
  boxShadow: '0 4px 12px rgba(0, 0, 0, 0.05)'
};

const titleStyle = {
  color: '#2d3748',
  fontSize: '28px',
  margin: '0 0 8px 0',
  fontWeight: 600
};

const subtitleStyle = {
  color: '#718096',
  fontSize: '16px',
  margin: '0',
  fontWeight: 400
};

const mainContentStyle = {
  display: 'grid',
  gridTemplateColumns: '1fr 1fr',
  gap: '24px',
  marginBottom: '32px'
};

const uploadCardStyle = {
  backgroundColor: '#fff',
  borderRadius: '16px',
  padding: '28px',
  boxShadow: '0 4px 12px rgba(0, 0, 0, 0.05)',
  display: 'flex',
  flexDirection: 'column'
};

const cardTitleStyle = {
  color: '#2d3748',
  fontSize: '20px',
  margin: '0 0 24px 0',
  fontWeight: 600,
  display: 'flex',
  alignItems: 'center'
};

const fileSelectAreaStyle = { marginBottom: '24px' };
const fileInputStyle = { display: 'none' };

const fileLabelStyle = {
  display: 'inline-flex',
  alignItems: 'center',
  padding: '14px 28px',
  backgroundColor: '#4299e1',
  color: 'white',
  borderRadius: '12px',
  cursor: 'pointer',
  transition: 'all 0.3s ease',
  fontSize: '16px',
  fontWeight: 500,
  boxShadow: '0 4px 12px rgba(66, 153, 225, 0.2)'
};

// 视频预览
const videoPreviewContainerStyle = {
  marginBottom: '24px',
  padding: '20px',
  backgroundColor: '#f7fafc',
  borderRadius: '12px',
  border: '1px solid #e8f4f8'
};

const previewTitleStyle = {
  color: '#2d3748',
  fontSize: '16px',
  margin: '0 0 16px 0',
  fontWeight: 600
};

const videoWrapperStyle = {
  width: '100%',
  borderRadius: '8px',
  overflow: 'hidden',
  boxShadow: '0 2px 8px rgba(0, 0, 0, 0.1)'
};

const videoStyle = {
  width: '100%',
  maxHeight: '350px',
  objectFit: 'contain',
  backgroundColor: '#000'
};

const previewHintStyle = {
  color: '#718096',
  fontSize: '13px',
  marginTop: '12px',
  marginBottom: '16px'
};

const framePredictionStyle = {
  color: '#2d3748',
  fontSize: '14px',
  marginTop: '8px',
  fontWeight: '500',
  padding: '8px 12px',
  backgroundColor: '#e8f4f8',
  borderRadius: '6px'
};

// 预测结果统计
const predictionStatsStyle = {
  marginTop: '20px',
  padding: '16px',
  backgroundColor: '#f9fafc',
  borderRadius: '8px',
  border: '1px solid #e8f4f8'
};

const statsTitleStyle = {
  color: '#2d3748',
  fontSize: '14px',
  margin: '0 0 12px 0',
  fontWeight: 600
};

const tagContainerStyle = {
  display: 'flex',
  flexWrap: 'wrap',
  marginBottom: '16px'
};

// 时间轴
const timelineContainerStyle = {
  marginTop: '20px',
  paddingTop: '16px',
  borderTop: '1px solid '#e2e8f0'
};

const timelineTitleStyle = {
  color: '#2d3748',
  fontSize: '14px',
  margin: '0 0 12px 0',
  fontWeight: 600
};

const timelineWrapStyle = {
  display: 'flex',
  height: '36px',
  overflowX: 'auto',
  backgroundColor: '#f0f0f0',
  borderRadius: '6px',
  scrollbarWidth: 'thin',
  scrollbarColor: '#4299e1 #f0f0f0'
};

const timelineHintStyle = {
  color: '#718096',
  fontSize: '12px',
  marginTop: '8px',
  marginBottom: '0'
};

// 提示信息
const messageStyle = {
  minHeight: '28px',
  fontSize: '15px',
  lineHeight: '1.6',
  marginBottom: '24px',
  color: '#4a5568',
  padding: '12px 16px',
  borderRadius: '8px',
  backgroundColor: '#f7fafc'
};

// 进度条
const progressContainerStyle = { marginBottom: '24px' };

const progressBarBgStyle = {
  height: '10px',
  backgroundColor: '#e2e8f0',
  borderRadius: '8px',
  overflow: 'hidden',
  position: 'relative'
};

const progressBarFillStyle = {
  height: '100%',
  backgroundColor: '#48bb78',
  borderRadius: '8px',
  transition: 'width 0.3s ease-in-out',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'flex-end'
};

const progressTextStyle = {
  color: '#fff',
  fontSize: '12px',
  paddingRight: '8px',
  fontWeight: 500
};

const progressDetailStyle = {
  fontSize: '13px',
  color: '#718096',
  marginTop: '8px'
};

// 加载
const loadingStyle = {
  display: 'flex',
  alignItems: 'center',
  padding: '20px',
  backgroundColor: '#e8f4f8',
  borderRadius: '12px',
  marginBottom: '24px'
};

const spinnerStyle = {
  width: '24px',
  height: '24px',
  border: '3px solid rgba(66, 153, 225, 0.2)',
  borderTop: '3px solid #4299e1',
  borderRadius: '50%',
  animation: 'spin 1s linear infinite',
  marginRight: '12px'
};

const smallSpinnerStyle = {
  width: '18px',
  height: '18px',
  border: '2px solid rgba(255, 255, 255, 0.3)',
  borderTop: '2px solid #fff',
  borderRadius: '50%',
  animation: 'spin 1s linear infinite',
  marginRight: '8px'
};

const tinySpinnerStyle = {
  width: '14px',
  height: '14px',
  border: '2px solid rgba(66, 153, 225, 0.2)',
  borderTop: '2px solid #4299e1',
  borderRadius: '50%',
  animation: 'spin 1s linear infinite',
  marginRight: '6px'
};

const loadingTextStyle = {
  color: '#2d3748',
  fontSize: '15px'
};

// 上传/预测结果展示框
const uploadResultContainerStyle = {
  marginBottom: '24px',
  padding: '16px',
  backgroundColor: '#f0fff4',
  borderRadius: '12px',
  border: '1px solid #c6f6d5'
};

const uploadResultTitleStyle = {
  margin: '0 0 12px 0',
  fontSize: '15px',
  fontWeight: 600,
  color: '#2f855a'
};

const uploadResultPreStyle = {
  margin: 0,
  padding: '12px',
  backgroundColor: '#fff',
  borderRadius: '8px',
  fontSize: '13px',
  lineHeight: 1.5,
  overflowX: 'auto',
  border: '1px solid #e2e8f0'
};

const buttonGroupStyle = {
  display: 'flex',
  gap: '16px',
  marginBottom: '24px'
};

// 历史记录
const historyCardStyle = {
  backgroundColor: '#fff',
  borderRadius: '16px',
  padding: '28px',
  boxShadow: '0 4px 12px rgba(0, 0, 0, 0.05)',
  display: 'flex',
  flexDirection: 'column'
};

const historyHeaderStyle = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  marginBottom: '24px',
  paddingBottom: '16px',
  borderBottom: '1px solid #f0f0f0'
};

const historyLoadingStyle = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  padding: '64px 0',
  color: '#718096'
};

const emptyHistoryStyle = {
  textAlign: 'center',
  padding: '64px 24px',
  color: '#718096'
};

const emptyHintStyle = {
  fontSize: '14px',
  marginTop: '8px',
  color: '#a0aec0'
};

const historyListStyle = {
  display: 'flex',
  flexDirection: 'column',
  gap: '12px',
  maxHeight: '600px',
  overflowY: 'auto',
  paddingRight: '8px'
};

const historyItemStyle = {
  padding: '16px',
  backgroundColor: '#f7fafc',
  borderRadius: '12px',
  transition: 'all 0.3s ease',
  cursor: 'pointer'
};

const historyItemHeaderStyle = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between'
};

const historyItemTitleStyle = {
  display: 'flex',
  alignItems: 'center',
  gap: '8px'
};

const successTagStyle = {
  padding: '4px 10px',
  backgroundColor: 'rgba(72, 187, 120, 0.1)',
  color: '#48bb78',
  borderRadius: '16px',
  fontSize: '12px',
  fontWeight: 500
};

const errorTagStyle = {
  padding: '4px 10px',
  backgroundColor: 'rgba(229, 62, 62, 0.1)',
  color: '#e53e3e',
  borderRadius: '16px',
  fontSize: '12px',
  fontWeight: 500
};

const filenameStyle = {
  color: '#2d3748',
  fontSize: '15px',
  fontWeight: 500
};

const historyItemMetaStyle = {
  display: 'flex',
  alignItems: 'center',
  gap: '8px'
};

const timeStyle = {
  color: '#718096',
  fontSize: '12px'
};

const expandIconStyle = {
  color: '#4299e1',
  fontSize: '14px',
  fontWeight: 600
};

const historyItemDetailStyle = {
  marginTop: '16px',
  paddingTop: '16px',
  borderTop: '1px solid #e2e8f0'
};

const detailRowStyle = {
  display: 'flex',
  flexDirection: 'column',
  marginBottom: '12px'
};

const detailLabelStyle = {
  color: '#718096',
  fontSize: '13px',
  marginBottom: '4px'
};

const detailValueStyle = {
  color: '#2d3748',
  fontSize: '14px',
  wordBreak: 'break-all'
};

const predictionArrayStyle = {
  display: 'flex',
  flexWrap: 'wrap',
  gap: '8px',
  maxHeight: '150px',
  overflowY: 'auto',
  padding: '12px',
  backgroundColor: '#fff',
  borderRadius: '8px',
  boxShadow: '0 1px 3px rgba(0, 0, 0, 0.05)'
};

const predictionItemStyle = {
  padding: '6px 12px',
  backgroundColor: '#e8f4f8',
  color: '#2d3748',
  borderRadius: '6px',
  fontSize: '13px',
  fontWeight: 500
};

const footerStyle = {
  textAlign: 'center',
  color: '#718096',
  fontSize: '13px',
  padding: '24px 0',
  borderTop: '1px solid #f0f0f0'
};

export default VideoUpload;
