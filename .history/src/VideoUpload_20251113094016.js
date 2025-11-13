import React, { useState, useRef, useEffect } from 'react';

const VideoUpload = () => {
  // 原有状态
  const [file, setFile] = useState(null);               
  const [isProcessing, setIsProcessing] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [result, setResult] = useState(null);           
  const [message, setMessage] = useState('');           
  const [uploadProgress, setUploadProgress] = useState(0);
  const [currentChunk, setCurrentChunk] = useState(0);    
  const [predictionResult, setPredictionResult] = useState(null);
  const [isInferencing, setIsInferencing] = useState(false);

  // 新增：历史记录相关状态
  const [historyTasks, setHistoryTasks] = useState([]); // 存储数据库返回的历史任务
  const [isLoadingHistory, setIsLoadingHistory] = useState(false); // 历史记录加载状态
  const [expandedTaskId, setExpandedTaskId] = useState(null); // 展开详情的任务ID

  // 引用保持不变
  const totalChunksRef = useRef(0);                     
  const uploadIdRef = useRef('');                       
  const chunkSizeRef = useRef(5 * 1024 * 1024);          // 5MB分片
  const abortControllerRef = useRef(null);              

  // 服务地址（新增历史记录接口地址）
  const REMOTE_API_URL = 'http://120.55.94.127:8001';
  const SPRING_BOOT_URL = 'http://localhost:8080/api/v1/video-tasks/upload-video';
  const SPRING_BOOT_HISTORY_URL = 'http://localhost:8080/api/v1/video-tasks/history'; // 新增历史接口

  // --------------------------
  // 新增：调用后端历史记录接口
  // --------------------------
  const fetchHistoryTasks = async () => {
    setIsLoadingHistory(true);
    setMessage('正在加载历史记录...');
    try {
      const response = await fetch(SPRING_BOOT_HISTORY_URL, {
        method: 'GET',
        credentials: 'include' // 处理跨域凭证
      });

      if (!response.ok) throw new Error('加载历史记录失败');
      const data = await response.json();
      setHistoryTasks(data);
      setMessage(`成功加载 ${data.length} 条历史记录`);
    } catch (err) {
      setMessage(`历史记录加载失败：${err.message}`);
      setHistoryTasks([]);
    } finally {
      setIsLoadingHistory(false);
    }
  };

  // 组件挂载时加载历史记录
  useEffect(() => {
    fetchHistoryTasks();
  }, []);

  // 处理文件选择（优化提示文案）
  const handleFileSelect = (e) => {
    const selected = e.target.files[0];
    if (selected) {
      if (selected.type === 'video/mp4') {
        setFile(selected);
        setMessage(`✅ 已选择文件：${selected.name}（大小：${formatFileSize(selected.size)}）`);
        // 重置状态
        setResult(null);
        setPredictionResult(null);
        setUploadProgress(0);
        setCurrentChunk(0);
        totalChunksRef.current = 0;
        uploadIdRef.current = '';
      } else {
        setMessage('❌ 请选择MP4格式的视频文件！');
        setFile(null);
      }
    }
  };

  // 格式化文件大小（保持原有）
  const formatFileSize = (bytes) => {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    if (bytes < 1024 * 1024 * 1024) return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
    return (bytes / (1024 * 1024 * 1024)).toFixed(1) + ' GB';
  };

  // 格式化时间（新增：用于历史记录）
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

  // 校验是否存在同名视频（保持原有）
  const checkDuplicateVideo = async () => {
    try {
      setMessage(`🔍 正在校验是否存在同名视频：${file.name}...`);
      const response = await fetch(`${REMOTE_API_URL}/check/video-exists?filename=${encodeURIComponent(file.name)}`);
      if (!response.ok) throw new Error('校验同名视频失败');
      
      const checkResult = await response.json();
      if (checkResult.exists) {
        setResult({
          video_path: checkResult.video_path,
          file_size: checkResult.file_size
        });
        setMessage(`✅ 已存在同名视频，开始获取预测结果...`);
        await callSpringBootInference(checkResult.video_path);
        // 重新加载历史记录（同步最新状态）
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

  // 1. 初始化分片上传（保持原有）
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

  // 2. 上传单个分片（保持原有）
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

  // 3. 批量上传所有分片（保持原有）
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

  // 调用SpringBoot接口（保持原有，优化错误提示）
  const callSpringBootInference = async (videoPath) => {
    try {
      setIsInferencing(true);
      setMessage('🔄 正在调用后端接口进行视频分割和预测...');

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

      const result = await response.json();
      if (result.predictions) {
        const predictionsArray = JSON.parse(result.predictions);
        setPredictionResult(predictionsArray);
        setMessage('🎉 预测完成！已获取结果数组');
      } else {
        throw new Error('预测结果格式异常，未找到predictions字段');
      }
    } catch (err) {
      setMessage(`❌ 预测失败：${err.message}`);
      setPredictionResult(null);
    } finally {
      setIsInferencing(false);
    }
  };

  // 4. 完成上传并合并（保持原有，新增重新加载历史记录）
  const completeUpload = async () => {
    try {
      const response = await fetch(`${REMOTE_API_URL}/upload/complete`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ upload_id: uploadIdRef.current })
      });

      if (!response.ok) throw new Error('合并文件失败');
      const data = await response.json();
      setResult(data);
      setMessage(`✅ 上传成功！合并后的视频路径：${data.video_path}`);

      await callSpringBootInference(data.video_path);
      // 上传完成后重新加载历史记录
      fetchHistoryTasks();
      return true;
    } catch (err) {
      setMessage(`❌ 合并失败：${err.message}`);
      return false;
    }
  };

  // 总入口：保持原有流程
  const handleUpload = async () => {
    if (!file) {
      setMessage('❌ 请先选择视频文件！');
      return;
    }

    setIsProcessing(true);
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

  // 取消上传（保持原有）
  const handleCancel = () => {
    if (isUploading) {
      abortControllerRef.current?.abort();
      setMessage('⚠️ 正在取消上传...');
    }
  };

  // 切换历史任务详情展开/收起
  const toggleTaskDetail = (taskId) => {
    setExpandedTaskId(expandedTaskId === taskId ? null : taskId);
  };

  // --------------------------
  // 渲染部分：美化界面+历史记录展示
  // --------------------------
  return (
    <div style={containerStyle}>
      {/* 页面标题 */}
      <div style={headerStyle}>
        <h1 style={titleStyle}>📹 视频动作预测平台</h1>
        <p style={subtitleStyle}>支持大视频分片上传、重复检测、动作预测及历史记录查询</p>
      </div>

      {/* 主内容区：卡片式布局 */}
      <div style={mainContentStyle}>
        {/* 左侧：上传与预测区域 */}
        <div style={uploadCardStyle}>
          <h2 style={cardTitleStyle}>上传视频并预测</h2>

          {/* 文件选择区域 */}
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

          {/* 提示信息 */}
          <div style={messageStyle}>{message}</div>

          {/* 上传进度条 */}
          {isUploading && (
            <div style={progressContainerStyle}>
              <div style={progressBarBgStyle}>
                <div 
                  style={{
                    ...progressBarFillStyle,
                    width: `${uploadProgress}%`
                  }}
                >
                  <span style={progressTextStyle}>{uploadProgress}%</span>
                </div>
              </div>
              <div style={progressDetailStyle}>
                分片进度: {currentChunk}/{totalChunksRef.current} | 已上传: {formatFileSize(currentChunk * chunkSizeRef.current)}
              </div>
            </div>
          )}

          {/* 预测中状态（带加载动画） */}
          {isInferencing && (
            <div style={loadingStyle}>
              <div style={spinnerStyle}></div>
              <span style={loadingTextStyle}>正在进行视频分割和动作预测，请稍候...</span>
            </div>
          )}

          {/* 操作按钮 */}
          <div style={buttonGroupStyle}>
            <button
              onClick={handleUpload}
              disabled={!file || isProcessing}
              style={primaryButtonStyle(isProcessing)}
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
              onClick={handleCancel}
              disabled={!isUploading}
              style={cancelButtonStyle}
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" fill="currentColor" viewBox="0 0 16 16" style={{ marginRight: '6px' }}>
                <path d="M4.646 4.646a.5.5 0 0 1 .708 0L8 7.293l2.646-2.647a.5.5 0 0 1 .708.708L8.707 8l2.647 2.646a.5.5 0 0 1-.708.708L8 8.707l-2.646 2.647a.5.5 0 0 1-.708-.708L7.293 8 4.646 5.354a.5.5 0 0 1 0-.708z"/>
              </svg>
              取消上传
            </button>
          </div>

          {/* 预测结果展示 */}
          {predictionResult && (
            <div style={predictionCardStyle}>
              <h3 style={predictionTitleStyle}>📊 预测结果</h3>
              <div style={predictionArrayStyle}>
                {predictionResult.map((value, index) => (
                  <span key={index} style={predictionItemStyle}>
                    {value}
                  </span>
                ))}
              </div>
              <p style={predictionNoteStyle}>
                注：数组中每个数字代表对应视频帧的动作类别（19表示特定动作类别）
              </p>
            </div>
          )}
        </div>

        {/* 右侧：历史记录区域 */}
        <div style={historyCardStyle}>
          <div style={historyHeaderStyle}>
            <h2 style={cardTitleStyle}>历史任务记录</h2>
            <button 
              style={refreshButtonStyle}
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

          {/* 历史记录加载状态 */}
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
                // 解析预测结果（字符串转数组）
                let taskPredictions = [];
                try {
                  taskPredictions = task.predictions && task.predictions.startsWith('[') ? JSON.parse(task.predictions) : [task.predictions];
                } catch (e) {
                  taskPredictions = [task.predictions];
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

                    {/* 展开详情 */}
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
                            {taskPredictions.map((val, idx) => (
                              <span key={idx} style={predictionItemStyle}>
                                {val}
                              </span>
                            ))}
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
        <p>© 2025 视频动作预测平台 | 分片大小：5MB | 支持格式：MP4</p>
      </div>
    </div>
  );
};

// --------------------------
// 美化样式定义（现代简约风格）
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

// 上传区域卡片样式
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

cardTitleStyle['::before'] = {
  content: '"•"',
  color: '#4299e1',
  marginRight: '8px',
  fontSize: '28px'
};

const fileSelectAreaStyle = {
  marginBottom: '24px'
};

const fileInputStyle = {
  display: 'none'
};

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

fileLabelStyle[':hover'] = {
  backgroundColor: '#3182ce',
  transform: 'translateY(-2px)',
  boxShadow: '0 6px 16px rgba(66, 153, 225, 0.25)'
};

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

// 进度条样式
const progressContainerStyle = {
  marginBottom: '24px'
};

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

// 加载动画样式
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

// 加载动画关键帧
const styleSheet = document.createElement('style');
styleSheet.textContent = `
  @keyframes spin {
    0% { transform: rotate(0deg); }
    100% { transform: rotate(360deg); }
  }
`;
document.head.appendChild(styleSheet);

const loadingTextStyle = {
  color: '#2d3748',
  fontSize: '15px'
};

// 按钮样式
const buttonGroupStyle = {
  display: 'flex',
  gap: '16px',
  marginBottom: '24px'
};

const primaryButtonStyle = (isDisabled) => ({
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  padding: '14px 28px',
  backgroundColor: isDisabled ? '#a0aec0' : '#4299e1',
  color: 'white',
  border: 'none',
  borderRadius: '12px',
  cursor: isDisabled ? 'not-allowed' : 'pointer',
  transition: 'all 0.3s ease',
  fontSize: '16px',
  fontWeight: 500,
  boxShadow: isDisabled ? 'none' : '0 4px 12px rgba(66, 153, 225, 0.2)'
});

primaryButtonStyle[':hover'] = {
  backgroundColor: isDisabled ? '#a0aec0' : '#3182ce',
  transform: isDisabled ? 'none' : 'translateY(-2px)',
  boxShadow: isDisabled ? 'none' : '0 6px 16px rgba(66, 153, 225, 0.25)'
};

const cancelButtonStyle = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  padding: '14px 28px',
  backgroundColor: '#f5f5f5',
  color: '#4a5568',
  border: 'none',
  borderRadius: '12px',
  cursor: 'pointer',
  transition: 'all 0.3s ease',
  fontSize: '16px',
  fontWeight: 500
};

cancelButtonStyle[':hover'] = {
  backgroundColor: '#e5e5e5',
  transform: 'translateY(-2px)'
};

// 预测结果样式
const predictionCardStyle = {
  marginTop: 'auto',
  padding: '24px',
  backgroundColor: '#f7fafc',
  borderRadius: '12px',
  border: '1px solid #e8f4f8'
};

const predictionTitleStyle = {
  color: '#2d3748',
  fontSize: '18px',
  margin: '0 0 16px 0',
  fontWeight: 600
};

const predictionArrayStyle = {
  display: 'flex',
  flexWrap: 'wrap',
  gap: '8px',
  marginBottom: '16px',
  maxHeight: '200px',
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

const predictionNoteStyle = {
  color: '#718096',
  fontSize: '13px',
  margin: '0'
};

// 历史记录区域样式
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

const refreshButtonStyle = {
  display: 'inline-flex',
  alignItems: 'center',
  padding: '8px 16px',
  backgroundColor: '#f7fafc',
  color: '#4299e1',
  border: 'none',
  borderRadius: '8px',
  cursor: 'pointer',
  transition: 'background-color 0.3s ease',
  fontSize: '14px'
};

refreshButtonStyle[':hover'] = {
  backgroundColor: '#e8f4f8'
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

historyItemStyle[':hover'] = {
  backgroundColor: '#edf2f7',
  transform: 'translateX(4px)'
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

// 页脚样式
const footerStyle = {
  textAlign: 'center',
  color: '#718096',
  fontSize: '13px',
  padding: '24px 0',
  borderTop: '1px solid #f0f0f0'
};

export default VideoUpload;

// import React, { useState, useRef } from 'react';

// const VideoUpload = () => {
//   // 原有状态保持不变
//   const [file, setFile] = useState(null);               
//   const [isProcessing, setIsProcessing] = useState(false);
//   const [isUploading, setIsUploading] = useState(false);
//   const [result, setResult] = useState(null);           
//   const [message, setMessage] = useState('');           
//   const [uploadProgress, setUploadProgress] = useState(0);
//   const [currentChunk, setCurrentChunk] = useState(0);    
//   // 新增：存储预测结果数组
//   const [predictionResult, setPredictionResult] = useState(null);
//   // 新增：标记是否正在调用SpringBoot接口
//   const [isInferencing, setIsInferencing] = useState(false);

//   // 引用保持不变
//   const totalChunksRef = useRef(0);                     
//   const uploadIdRef = useRef('');                       
//   const chunkSizeRef = useRef(5 * 1024 * 1024);          // 5MB分片
//   const abortControllerRef = useRef(null);              

//   // 服务地址（新增SpringBoot接口地址）
//   const REMOTE_API_URL = 'http://120.55.94.127:8001'; // FastAPI地址
//   const SPRING_BOOT_URL = 'http://localhost:8080/api/v1/video-tasks/upload-video'; // SpringBoot接口地址

//   // 处理文件选择（保持原有）
//   const handleFileSelect = (e) => {
//     const selected = e.target.files[0];
//     if (selected) {
//       if (selected.type === 'video/mp4') {
//         setFile(selected);
//         setMessage(`已选择文件: ${selected.name}（大小：${formatFileSize(selected.size)}）`);
//         // 重置状态（新增预测结果重置）
//         setResult(null);
//         setPredictionResult(null);
//         setUploadProgress(0);
//         setCurrentChunk(0);
//         totalChunksRef.current = 0;
//         uploadIdRef.current = '';
//       } else {
//         setMessage('请选择MP4格式的视频文件！');
//         setFile(null);
//       }
//     }
//   };

//   // 格式化文件大小（保持原有）
//   const formatFileSize = (bytes) => {
//     if (bytes < 1024) return bytes + ' B';
//     if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
//     if (bytes < 1024 * 1024 * 1024) return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
//     return (bytes / (1024 * 1024 * 1024)).toFixed(1) + ' GB';
//   };

//   // 校验是否存在同名视频（保持原有）
//   const checkDuplicateVideo = async () => {
//     try {
//       setMessage(`正在校验是否存在同名视频：${file.name}...`);
//       const response = await fetch(`${REMOTE_API_URL}/check/video-exists?filename=${encodeURIComponent(file.name)}`);
//       if (!response.ok) throw new Error('校验同名视频失败');
      
//       const checkResult = await response.json();
//       if (checkResult.exists) {
//         setResult({
//           video_path: checkResult.video_path,
//           file_size: checkResult.file_size
//         });
//         setMessage(`✅ 已存在同名视频，开始获取预测结果...`);
//         // 新增：若存在同名视频，直接调用预测接口
//         await callSpringBootInference(checkResult.video_path);
//         return true;
//       }
//       setMessage(`未找到同名视频，开始分片上传...`);
//       return false;
//     } catch (err) {
//       setMessage(`校验同名视频失败：${err.message}，将继续上传`);
//       return false;
//     }
//   };

//   // 1. 初始化分片上传（保持原有）
//   const initUpload = async () => {
//     try {
//       const response = await fetch(`${REMOTE_API_URL}/upload/init`, {
//         method: 'POST',
//         headers: { 'Content-Type': 'application/json' },
//         body: JSON.stringify({
//           filename: file.name,
//           total_size: file.size,
//           chunk_size: chunkSizeRef.current
//         })
//       });

//       if (!response.ok) throw new Error('初始化上传失败');
//       const data = await response.json();
//       uploadIdRef.current = data.upload_id;
//       totalChunksRef.current = data.total_chunks;
//       setMessage(`初始化成功！共${totalChunksRef.current}个分片，每个分片${formatFileSize(chunkSizeRef.current)}`);
//       return true;
//     } catch (err) {
//       setMessage(`初始化失败：${err.message}`);
//       return false;
//     }
//   };

//   // 2. 上传单个分片（保持原有）
//   const uploadSingleChunk = async (chunkIndex) => {
//     const start = chunkIndex * chunkSizeRef.current;
//     const end = Math.min(start + chunkSizeRef.current, file.size);
//     const chunkBlob = file.slice(start, end);

//     const formData = new FormData();
//     formData.append('file', chunkBlob);
//     formData.append('upload_id', uploadIdRef.current);
//     formData.append('chunk_index', chunkIndex);

//     try {
//       const response = await fetch(`${REMOTE_API_URL}/upload/chunk`, {
//         method: 'POST',
//         body: formData,
//         signal: abortControllerRef.current?.signal
//       });

//       if (!response.ok) {
//         const errData = await response.json().catch(() => ({ detail: '未知错误' }));
//         throw new Error(`分片${chunkIndex}上传失败：${errData.detail}`);
//       }

//       const progress = Math.round(((chunkIndex + 1) / totalChunksRef.current) * 100);
//       setUploadProgress(progress);
//       setCurrentChunk(chunkIndex + 1);
//       setMessage(`分片${chunkIndex + 1}/${totalChunksRef.current}上传成功（${formatFileSize(chunkBlob.size)}）`);
//       return true;
//     } catch (err) {
//       setMessage(`分片${chunkIndex}上传失败：${err.message}`);
//       return false;
//     }
//   };

//   // 3. 批量上传所有分片（保持原有）
//   const uploadAllChunks = async () => {
//     for (let i = 0; i < totalChunksRef.current; i++) {
//       if (abortControllerRef.current?.signal.aborted) {
//         setMessage('上传已取消');
//         return false;
//       }

//       const success = await uploadSingleChunk(i);
//       if (!success) return false;
//     }
//     return true;
//   };

// // 仅展示核心修改的函数，其他代码保持不变

// // --------------------------
// // 修改：调用SpringBoot接口（使用form-data传递videoPath）
// // --------------------------
// const callSpringBootInference = async (videoPath) => {
//   try {
//     setIsInferencing(true);
//     setMessage('正在调用后端接口进行视频分割和预测...');

//     // 创建FormData对象，模拟Postman的form-data格式
//     const formData = new FormData();
//     formData.append('videoPath', videoPath); // key为videoPath，value为FastAPI返回的视频路径

//     // 调用SpringBoot接口，使用form-data传递参数
//     const response = await fetch(SPRING_BOOT_URL, {
//       method: 'POST',
//       body: formData, // 传递FormData对象
//       credentials: 'include' // 处理跨域凭证（如需要）
//     });

//     if (!response.ok) {
//       const errorData = await response.json().catch(() => ({ message: '预测接口返回异常' }));
//       throw new Error(errorData.message || `HTTP错误：${response.status}`);
//     }

//     const result = await response.json();
//     // 解析后端返回的predictions（你的示例中是字符串，需转为数组）
//     if (result.predictions) {
//       // 注意：你的接口返回的predictions是字符串（如"[19,19,...]"），需转为数组
//       const predictionsArray = JSON.parse(result.predictions);
//       setPredictionResult(predictionsArray);
//       setMessage('预测完成！已获取结果数组');
//     } else {
//       throw new Error('预测结果格式异常，未找到predictions字段');
//     }
//   } catch (err) {
//     setMessage(`预测失败：${err.message}`);
//     setPredictionResult(null);
//   } finally {
//     setIsInferencing(false);
//   }
// };

//   // 4. 完成上传并合并（修改：合并后调用预测接口）
//   const completeUpload = async () => {
//     try {
//       const response = await fetch(`${REMOTE_API_URL}/upload/complete`, {
//         method: 'POST',
//         headers: { 'Content-Type': 'application/json' },
//         body: JSON.stringify({ upload_id: uploadIdRef.current })
//       });

//       if (!response.ok) throw new Error('合并文件失败');
//       const data = await response.json();
//       setResult(data);
//       setMessage(`上传成功！合并后的视频路径：${data.video_path}`);

//       // 新增：上传完成后调用SpringBoot预测接口
//       await callSpringBootInference(data.video_path);
//       return true;
//     } catch (err) {
//       setMessage(`合并失败：${err.message}`);
//       return false;
//     }
//   };

//   // 总入口：保持原有流程（上传完成后自动触发预测）
//   const handleUpload = async () => {
//     if (!file) {
//       setMessage('请先选择视频文件！');
//       return;
//     }

//     setIsProcessing(true);
//     abortControllerRef.current = new AbortController();

//     try {
//       const hasDuplicate = await checkDuplicateVideo();
//       if (hasDuplicate) return;

//       const initSuccess = await initUpload();
//       if (!initSuccess) return;

//       setIsUploading(true);

//       const uploadSuccess = await uploadAllChunks();
//       if (!uploadSuccess) return;

//       await completeUpload();
//     } catch (err) {
//       setMessage(`上传失败：${err.message}`);
//     } finally {
//       setIsProcessing(false);
//       setIsUploading(false);
//     }
//   };

//   // 取消上传（保持原有）
//   const handleCancel = () => {
//     if (isUploading) {
//       abortControllerRef.current?.abort();
//       setMessage('正在取消上传...');
//     }
//   };

//   // 渲染部分（新增预测结果展示）
//   return (
//     <div style={containerStyle}>
//       <h2 style={titleStyle}>大视频上传与预测全流程工具</h2>
      
//       {/* 文件选择区域 */}
//       <div style={inputContainer}>
//         <input
//           type="file"
//           accept="video/mp4"
//           onChange={handleFileSelect}
//           style={fileInputStyle}
//           id="video-upload"
//           disabled={isProcessing}
//         />
//         <label htmlFor="video-upload" style={labelStyle}>
//           点击选择MP4视频（自动分片为5MB/片，上传后自动预测）
//         </label>
//       </div>

//       {/* 提示信息 */}
//       <p style={messageStyle}>{message}</p>

//       {/* 上传进度条 */}
//       {isUploading && (
//         <div style={progressContainer}>
//           <div style={progressBarBackground}>
//             <div 
//               style={{
//                 ...progressBarFill,
//                 width: `${uploadProgress}%`
//               }}
//             />
//           </div>
//           <div style={progressText}>
//             上传进度: {uploadProgress}% | 当前分片: {currentChunk}/{totalChunksRef.current}
//           </div>
//         </div>
//       )}

//       {/* 预测中状态提示（新增） */}
//       {isInferencing && (
//         <div style={inferenceStatusStyle}>
//           ⏳ 正在进行视频分割和动作预测，请稍候...
//         </div>
//       )}

//       {/* 操作按钮 */}
//       <div style={buttonsContainer}>
//         <button
//           onClick={handleUpload}
//           disabled={!file || isProcessing}
//           style={buttonStyle(isProcessing, false)}
//         >
//           {isProcessing ? '处理中...' : '一键上传并预测'}
//         </button>
        
//         <button
//           onClick={handleCancel}
//           disabled={!isUploading}
//           style={buttonStyle(true, true)}
//         >
//           取消上传
//         </button>
//       </div>

//       {/* 上传结果 */}
//       {result && !predictionResult && (
//         <div style={resultStyle}>
//           <h3>上传完成！</h3>
//           <p>远程服务器视频路径：{result.video_path}</p>
//           <p>文件大小：{formatFileSize(result.file_size)}</p>
//         </div>
//       )}

//       {/* 预测结果展示（新增） */}
//       {predictionResult && (
//         <div style={predictionStyle}>
//           <h3>📊 预测结果数组</h3>
//           <div style={predictionArrayStyle}>
//             {Array.isArray(predictionResult) ? (
//               predictionResult.map((value, index) => (
//                 <span key={index} style={predictionItemStyle}>
//                   {value}
//                 </span>
//               ))
//             ) : (
//               <p>预测结果格式异常：{JSON.stringify(predictionResult)}</p>
//             )}
//           </div>
//           <p style={predictionNoteStyle}>
//             注：数组元素为视频分割后的动作类别预测结果
//           </p>
//         </div>
//       )}
//     </div>
//   );
// };

// // 样式定义（新增预测相关样式）
// const containerStyle = {
//   maxWidth: '800px',
//   margin: '20px auto',
//   padding: '20px',
//   border: '1px solid #ddd',
//   borderRadius: '8px',
//   boxShadow: '0 2px 4px rgba(0,0,0,0.1)'
// };

// const titleStyle = {
//   color: '#333',
//   textAlign: 'center'
// };

// const inputContainer = {
//   margin: '20px 0'
// };

// const fileInputStyle = {
//   display: 'none'
// };

// const labelStyle = {
//   display: 'inline-block',
//   padding: '10px 20px',
//   backgroundColor: '#007bff',
//   color: 'white',
//   borderRadius: '4px',
//   cursor: 'pointer',
//   transition: 'background-color 0.3s'
// };

// const messageStyle = {
//   color: '#666',
//   minHeight: '24px',
//   marginTop: '10px'
// };

// const progressContainer = {
//   margin: '20px 0'
// };

// const progressBarBackground = {
//   height: '20px',
//   backgroundColor: '#eee',
//   borderRadius: '10px',
//   overflow: 'hidden'
// };

// const progressBarFill = {
//   height: '100%',
//   backgroundColor: '#28a745',
//   transition: 'width 0.3s'
// };

// const progressText = {
//   marginTop: '8px',
//   fontSize: '14px',
//   color: '#666'
// };

// const buttonsContainer = {
//   display: 'flex',
//   gap: '10px',
//   margin: '20px 0'
// };

// const buttonStyle = (isDisabled, isCancel) => ({
//   padding: '10px 20px',
//   border: 'none',
//   borderRadius: '4px',
//   cursor: isDisabled ? 'not-allowed' : 'pointer',
//   backgroundColor: isCancel ? '#dc3545' : '#007bff',
//   color: 'white',
//   opacity: isDisabled ? 0.7 : 1
// });

// const resultStyle = {
//   marginTop: '20px',
//   padding: '15px',
//   border: '1px solid #28a745',
//   borderRadius: '4px',
//   backgroundColor: 'rgba(40, 167, 69, 0.1)'
// };

// // 新增：预测相关样式
// const inferenceStatusStyle = {
//   marginTop: '15px',
//   padding: '10px',
//   color: '#0066cc',
//   backgroundColor: 'rgba(0, 102, 204, 0.1)',
//   borderRadius: '4px'
// };

// const predictionStyle = {
//   marginTop: '20px',
//   padding: '15px',
//   border: '1px solid #007bff',
//   borderRadius: '4px',
//   backgroundColor: 'rgba(0, 123, 255, 0.05)'
// };

// const predictionArrayStyle = {
//   margin: '15px 0',
//   padding: '10px',
//   backgroundColor: 'white',
//   borderRadius: '4px',
//   wordBreak: 'break-all'
// };

// const predictionItemStyle = {
//   display: 'inline-block',
//   margin: '0 5px 5px 0',
//   padding: '3px 8px',
//   backgroundColor: '#f0f0f0',
//   borderRadius: '3px'
// };

// const predictionNoteStyle = {
//   marginTop: '10px',
//   fontSize: '14px',
//   color: '#666'
// };

// export default VideoUpload;

// import React, { useState, useRef } from 'react';

// const VideoUpload = () => {
//   // 状态管理（保持原有）
//   const [file, setFile] = useState(null);               
//   const [isProcessing, setIsProcessing] = useState(false);
//   const [isUploading, setIsUploading] = useState(false);
//   const [result, setResult] = useState(null);           
//   const [message, setMessage] = useState('');           
//   const [uploadProgress, setUploadProgress] = useState(0);
//   const [currentChunk, setCurrentChunk] = useState(0);    
//   const totalChunksRef = useRef(0);                     
//   const uploadIdRef = useRef('');                       
//   const chunkSizeRef = useRef(5 * 1024 * 1024);          // 5MB分片
//   const abortControllerRef = useRef(null);              

//   // 远程FastAPI地址（保持原有）
//   const REMOTE_API_URL = 'http://120.55.94.127:8001';

//   // 处理文件选择（保持原有）
//   const handleFileSelect = (e) => {
//     const selected = e.target.files[0];
//     if (selected) {
//       if (selected.type === 'video/mp4') {
//         setFile(selected);
//         setMessage(`已选择文件: ${selected.name}（大小：${formatFileSize(selected.size)}）`);
//         // 重置状态
//         setResult(null);
//         setUploadProgress(0);
//         setCurrentChunk(0);
//         totalChunksRef.current = 0;
//         uploadIdRef.current = '';
//       } else {
//         setMessage('请选择MP4格式的视频文件！');
//         setFile(null);
//       }
//     }
//   };

//   // 格式化文件大小（保持原有）
//   const formatFileSize = (bytes) => {
//     if (bytes < 1024) return bytes + ' B';
//     if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
//     if (bytes < 1024 * 1024 * 1024) return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
//     return (bytes / (1024 * 1024 * 1024)).toFixed(1) + ' GB';
//   };

//   // --------------------------
//   // 新增：校验是否存在同名视频
//   // --------------------------
//   const checkDuplicateVideo = async () => {
//     try {
//       setMessage(`正在校验是否存在同名视频：${file.name}...`);
//       // 调用FastAPI新增的校验接口
//       const response = await fetch(`${REMOTE_API_URL}/check/video-exists?filename=${encodeURIComponent(file.name)}`);
//       if (!response.ok) throw new Error('校验同名视频失败');
      
//       const checkResult = await response.json();
//       if (checkResult.exists) {
//         // 存在同名视频：直接返回结果，终止上传流程
//         setResult({
//           video_path: checkResult.video_path,
//           file_size: checkResult.file_size
//         });
//         setMessage(`✅ 已存在同名视频，无需上传！视频路径：${checkResult.video_path}`);
//         return true; // 标记为已存在
//       }
//       // 不存在：继续后续上传流程
//       setMessage(`未找到同名视频，开始分片上传...`);
//       return false;
//     } catch (err) {
//       setMessage(`校验同名视频失败：${err.message}，将继续上传`);
//       return false; // 校验失败也继续上传流程
//     }
//   };

//   // 1. 初始化分片上传（保持原有）
//   const initUpload = async () => {
//     try {
//       const response = await fetch(`${REMOTE_API_URL}/upload/init`, {
//         method: 'POST',
//         headers: { 'Content-Type': 'application/json' },
//         body: JSON.stringify({
//           filename: file.name,
//           total_size: file.size,
//           chunk_size: chunkSizeRef.current
//         })
//       });

//       if (!response.ok) throw new Error('初始化上传失败');
//       const data = await response.json();
//       uploadIdRef.current = data.upload_id;
//       totalChunksRef.current = data.total_chunks;
//       setMessage(`初始化成功！共${totalChunksRef.current}个分片，每个分片${formatFileSize(chunkSizeRef.current)}`);
//       return true;
//     } catch (err) {
//       setMessage(`初始化失败：${err.message}`);
//       return false;
//     }
//   };

//   // 2. 上传单个分片（保持原有）
//   const uploadSingleChunk = async (chunkIndex) => {
//     const start = chunkIndex * chunkSizeRef.current;
//     const end = Math.min(start + chunkSizeRef.current, file.size);
//     const chunkBlob = file.slice(start, end);

//     const formData = new FormData();
//     formData.append('file', chunkBlob);
//     formData.append('upload_id', uploadIdRef.current);
//     formData.append('chunk_index', chunkIndex);

//     try {
//       const response = await fetch(`${REMOTE_API_URL}/upload/chunk`, {
//         method: 'POST',
//         body: formData,
//         signal: abortControllerRef.current?.signal
//       });

//       if (!response.ok) {
//         const errData = await response.json().catch(() => ({ detail: '未知错误' }));
//         throw new Error(`分片${chunkIndex}上传失败：${errData.detail}`);
//       }

//       const progress = Math.round(((chunkIndex + 1) / totalChunksRef.current) * 100);
//       setUploadProgress(progress);
//       setCurrentChunk(chunkIndex + 1);
//       setMessage(`分片${chunkIndex + 1}/${totalChunksRef.current}上传成功（${formatFileSize(chunkBlob.size)}）`);
//       return true;
//     } catch (err) {
//       setMessage(`分片${chunkIndex}上传失败：${err.message}`);
//       return false;
//     }
//   };

//   // 3. 批量上传所有分片（保持原有）
//   const uploadAllChunks = async () => {
//     for (let i = 0; i < totalChunksRef.current; i++) {
//       if (abortControllerRef.current?.signal.aborted) {
//         setMessage('上传已取消');
//         return false;
//       }

//       const success = await uploadSingleChunk(i);
//       if (!success) return false;
//     }
//     return true;
//   };

//   // 4. 完成上传并合并（保持原有）
//   const completeUpload = async () => {
//     try {
//       const response = await fetch(`${REMOTE_API_URL}/upload/complete`, {
//         method: 'POST',
//         headers: { 'Content-Type': 'application/json' },
//         body: JSON.stringify({ upload_id: uploadIdRef.current })
//       });

//       if (!response.ok) throw new Error('合并文件失败');
//       const data = await response.json();
//       setResult(data);
//       setMessage(`上传成功！合并后的视频路径：${data.video_path}`);
//       return true;
//     } catch (err) {
//       setMessage(`合并失败：${err.message}`);
//       return false;
//     }
//   };

//   // --------------------------
//   // 总入口：调整为「先校验→再上传」
//   // --------------------------
//   const handleUpload = async () => {
//     if (!file) {
//       setMessage('请先选择视频文件！');
//       return;
//     }

//     // 初始化状态
//     setIsProcessing(true);
//     abortControllerRef.current = new AbortController();

//     try {
//       // 步骤1：先校验是否存在同名视频（新增核心步骤）
//       const hasDuplicate = await checkDuplicateVideo();
//       if (hasDuplicate) return; // 存在同名，直接返回，终止流程

//       // 步骤2：初始化上传（原有步骤）
//       const initSuccess = await initUpload();
//       if (!initSuccess) return;

//       // 步骤3：标记为上传中（原有步骤）
//       setIsUploading(true);

//       // 步骤4：上传所有分片（原有步骤）
//       const uploadSuccess = await uploadAllChunks();
//       if (!uploadSuccess) return;

//       // 步骤5：合并文件（原有步骤）
//       await completeUpload();
//     } catch (err) {
//       setMessage(`上传失败：${err.message}`);
//     } finally {
//       setIsProcessing(false);
//       setIsUploading(false);
//     }
//   };

//   // 取消上传（保持原有）
//   const handleCancel = () => {
//     if (isUploading) {
//       abortControllerRef.current?.abort();
//       setMessage('正在取消上传...');
//     }
//   };

//   // 渲染部分（保持原有）
//   return (
//     <div style={containerStyle}>
//       <h2 style={titleStyle}>大视频自动分片上传工具（远程服务器版）</h2>
      
//       {/* 文件选择区域 */}
//       <div style={inputContainer}>
//         <input
//           type="file"
//           accept="video/mp4"
//           onChange={handleFileSelect}
//           style={fileInputStyle}
//           id="video-upload"
//           disabled={isProcessing}
//         />
//         <label htmlFor="video-upload" style={labelStyle}>
//           点击选择MP4视频（自动分片为5MB/片，上传至远程服务器）
//         </label>
//       </div>

//       {/* 提示信息 */}
//       <p style={messageStyle}>{message}</p>

//       {/* 上传进度条 */}
//       {isUploading && (
//         <div style={progressContainer}>
//           <div style={progressBarBackground}>
//             <div 
//               style={{
//                 ...progressBarFill,
//                 width: `${uploadProgress}%`
//               }}
//             />
//           </div>
//           <div style={progressText}>
//             上传进度: {uploadProgress}% | 当前分片: {currentChunk}/{totalChunksRef.current}
//           </div>
//         </div>
//       )}

//       {/* 操作按钮 */}
//       <div style={buttonsContainer}>
//         <button
//           onClick={handleUpload}
//           disabled={!file || isProcessing}
//           style={buttonStyle(isProcessing, false)}
//         >
//           {isProcessing ? '处理中...' : '一键上传至远程服务器'}
//         </button>
        
//         <button
//           onClick={handleCancel}
//           disabled={!isUploading}
//           style={buttonStyle(true, true)}
//         >
//           取消上传
//         </button>
//       </div>

//       {/* 上传结果 */}
//       {result && (
//         <div style={resultStyle}>
//           <h3>操作完成！</h3>
//           <p>远程服务器视频路径：{result.video_path}</p>
//           <p>文件大小：{formatFileSize(result.file_size)}</p>
//           <p>可直接使用该路径调用远程 /extract 接口提取特征</p>
//         </div>
//       )}
//     </div>
//   );
// };

// // 样式定义（保持原有，省略重复代码）
// const containerStyle = { /* ... */ };
// const titleStyle = { /* ... */ };
// const inputContainer = { /* ... */ };
// const fileInputStyle = { /* ... */ };
// const labelStyle = { /* ... */ };
// const messageStyle = { /* ... */ };
// const progressContainer = { /* ... */ };
// const progressBarBackground = { /* ... */ };
// const progressBarFill = { /* ... */ };
// const progressText = { /* ... */ };
// const buttonsContainer = { /* ... */ };
// const buttonStyle = (isDisabled, isCancel) => ({ /* ... */ });
// const resultStyle = { /* ... */ };

// export default VideoUpload;