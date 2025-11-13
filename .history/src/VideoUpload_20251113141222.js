import React, { useState, useRef, useEffect } from 'react';

const VideoUpload = () => {
  // 核心状态
  const [file, setFile] = useState(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [message, setMessage] = useState('');
  const [uploadProgress, setUploadProgress] = useState(0);
  const [currentChunk, setCurrentChunk] = useState(0);

  // 上传结果（FastAPI 上传/合并）
  const [uploadResult, setUploadResult] = useState(null);
  // 预测结果（SpringBoot 返回）
  const [inferenceResult, setInferenceResult] = useState(null);

  // 视频预览
  const [videoPreviewUrl, setVideoPreviewUrl] = useState('');
  const videoRef = useRef(null);

  // 历史记录
  const [historyTasks, setHistoryTasks] = useState([]);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);
  const [expandedTaskId, setExpandedTaskId] = useState(null);

  // 上传相关引用
  const totalChunksRef = useRef(0);
  const uploadIdRef = useRef('');
  const chunkSizeRef = useRef(5 * 1024 * 1024); // 5MB
  const abortControllerRef = useRef(null);

  // 接口地址
  const REMOTE_API_URL = 'http://120.55.94.127:8001';
  const SPRING_BOOT_URL = 'http://localhost:8080/api/v1/video-tasks/upload-video';
  const SPRING_BOOT_HISTORY_URL = 'http://localhost:8080/api/v1/video-tasks/history';

  // 按钮基础样式
  const buttonStyles = `
    .primary-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      padding: 12px 24px;
      background-color: #4299e1;
      color: #fff;
      border: none;
      border-radius: 8px;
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
      background-color: #3182ce;
      transform: translateY(-1px);
    }

    .cancel-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      padding: 12px 24px;
      background-color: #edf2f7;
      color: #4a5568;
      border: none;
      border-radius: 8px;
      cursor: pointer;
      transition: all 0.2s ease;
      font-size: 14px;
      font-weight: 500;
    }
    .cancel-btn:disabled {
      background-color: #f7fafc;
      color: #a0aec0;
      cursor: not-allowed;
    }
    .cancel-btn:not(:disabled):hover {
      background-color: #e2e8f0;
      transform: translateY(-1px);
    }

    .refresh-btn {
      display: inline-flex;
      align-items: center;
      padding: 6px 12px;
      background-color: #f7fafc;
      color: #4299e1;
      border: none;
      border-radius: 6px;
      cursor: pointer;
      transition: background-color 0.2s ease;
      font-size: 13px;
    }
    .refresh-btn:disabled {
      color: #a0aec0;
      cursor: not-allowed;
    }
    .refresh-btn:not(:disabled):hover {
      background-color: #e8f4f8;
    }

    @keyframes spin {
      0% { transform: rotate(0deg); }
      100% { transform: rotate(360deg); }
    }
  `;

  // 工具函数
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

  // 历史记录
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
      console.error(err);
      setMessage(`历史记录加载失败：${err.message}`);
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

  // 文件选择
  const handleFileSelect = (e) => {
    const selected = e.target.files[0];
    if (!selected) return;

    if (selected.type !== 'video/mp4') {
      setMessage('❌ 请选择 MP4 格式的视频文件！');
      setFile(null);
      setVideoPreviewUrl('');
      setUploadResult(null);
      setInferenceResult(null);
      return;
    }

    setFile(selected);
    const previewUrl = URL.createObjectURL(selected);
    setVideoPreviewUrl(previewUrl);
    setMessage(`✅ 已选择文件：${selected.name}（大小：${formatFileSize(selected.size)}）`);

    // 重置状态
    setUploadResult(null);
    setInferenceResult(null);
    setUploadProgress(0);
    setCurrentChunk(0);
    totalChunksRef.current = 0;
    uploadIdRef.current = '';
  };

  // 同名视频校验
  const checkDuplicateVideo = async () => {
    try {
      setMessage(`🔍 正在校验是否存在同名视频：${file.name}...`);
      const response = await fetch(
        `${REMOTE_API_URL}/check/video-exists?filename=${encodeURIComponent(file.name)}`
      );
      if (!response.ok) throw new Error('校验同名视频失败');

      const checkResult = await response.json();

      if (checkResult.exists) {
        setMessage('✅ 已存在同名视频，直接获取预测结果...');
        setUploadResult(checkResult); // 显示 FastAPI 的检查结果

        const inference = await callSpringBootInference(checkResult.video_path);
        if (inference) {
          setInferenceResult(inference);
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

  // 分片上传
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
      const ok = await uploadSingleChunk(i);
      if (!ok) return false;
    }
    return true;
  };

  // 调用 SpringBoot 预测接口
  const callSpringBootInference = async (videoPath) => {
    try {
      setMessage('🔄 正在调用后端预测接口...');
      const formData = new FormData();
      formData.append('videoPath', videoPath);

      const response = await fetch(SPRING_BOOT_URL, {
        method: 'POST',
        body: formData,
        credentials: 'include'
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ message: '预测接口返回异常' }));
        throw new Error(errorData.message || `HTTP 错误：${response.status}`);
      }

      const result = await response.json();
      setMessage('🎉 预测完成！');
      return result;
    } catch (err) {
      setMessage(`❌ 预测失败：${err.message}`);
      return null;
    }
  };

  // 合并完成
  const completeUpload = async () => {
    try {
      const response = await fetch(`${REMOTE_API_URL}/upload/complete`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ upload_id: uploadIdRef.current })
      });

      if (!response.ok) throw new Error('合并文件失败');

      const data = await response.json(); // FastAPI 返回
      setUploadResult(data);
      setMessage(`✅ 上传成功！合并后的视频路径：${data.video_path}`);

      const inference = await callSpringBootInference(data.video_path);
      if (inference) {
        setInferenceResult(inference);
      }

      fetchHistoryTasks();
      return true;
    } catch (err) {
      setMessage(`❌ 合并失败：${err.message}`);
      return false;
    }
  };

  // 一键上传并预测
  const handleUpload = async () => {
    if (!file) {
      setMessage('❌ 请先选择视频文件！');
      return;
    }

    setIsProcessing(true);
    setUploadResult(null);
    setInferenceResult(null);
    abortControllerRef.current = new AbortController();

    try {
      const hasDuplicate = await checkDuplicateVideo();
      if (hasDuplicate) return;

      const okInit = await initUpload();
      if (!okInit) return;

      setIsUploading(true);
      const okUpload = await uploadAllChunks();
      if (!okUpload) return;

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

  // JSX
  return (
    <div style={pageOuterStyle}>
      <style>{buttonStyles}</style>
      <div style={containerStyle}>
        {/* 头部 */}
        <div style={headerStyle}>
          <h1 style={titleStyle}>📹 视频动作预测平台</h1>
          <p style={subtitleStyle}>分片上传 · 视频预览 · JSON 结果展示 · 历史记录</p>
        </div>

        {/* 上方：左 视频/上传 · 右 历史记录 */}
        <div style={mainContentStyle}>
          {/* 左侧：上传 + 预览 */}
          <div style={uploadCardStyle}>
            <h2 style={cardTitleStyle}>上传视频并预测</h2>

            {/* 选择文件 */}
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

            {/* 视频预览（宽度固定） */}
            {videoPreviewUrl && (
              <div style={videoPreviewContainerStyle}>
                <div style={videoWrapperStyle}>
                  <video
                    ref={videoRef}
                    src={videoPreviewUrl}
                    controls
                    style={videoStyle}
                  >
                    您的浏览器不支持 HTML5 视频播放
                  </video>
                </div>
                <p style={previewHintStyle}>
                  说明：预览视频为本地临时文件，未上传至服务器。
                </p>
              </div>
            )}

            {/* 消息 & 进度 */}
            <div style={messageStyle}>{message}</div>

            {isUploading && (
              <div style={progressContainerStyle}>
                <div style={progressBarBgStyle}>
                  <div style={{ ...progressBarFillStyle, width: `${uploadProgress}%` }}>
                    <span style={progressTextStyle}>{uploadProgress}%</span>
                  </div>
                </div>
                <div style={progressDetailStyle}>
                  分片进度：{currentChunk}/{totalChunksRef.current}，已上传：
                  {formatFileSize(currentChunk * chunkSizeRef.current)}
                </div>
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

            {isLoadingHistory ? (
              <div style={historyLoadingStyle}>正在加载历史记录...</div>
            ) : historyTasks.length === 0 ? (
              <div style={emptyHistoryStyle}>
                <p>暂无历史任务记录</p>
                <p style={emptyHintStyle}>上传并预测视频后，这里会显示历史记录</p>
              </div>
            ) : (
              <div style={historyListStyle}>
                {historyTasks.map((task) => (
                  <div key={task.id} style={historyItemStyle}>
                    <div
                      style={historyItemHeaderStyle}
                      onClick={() => toggleTaskDetail(task.id)}
                    >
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
                        <pre style={historyJsonPreStyle}>
{JSON.stringify(task, null, 2)}
                        </pre>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* ⭐ 下方：JSON 结果总容器（宽度 = 上面两个加起来） */}
        {(uploadResult || inferenceResult) && (
          <div style={jsonSectionStyle}>
            <h2 style={jsonSectionTitleStyle}>接口返回 JSON</h2>
            <div style={jsonSectionInnerStyle}>
              {uploadResult && (
                <div style={jsonCardStyle}>
                  <h3 style={jsonTitleStyle}>📦 上传 / 合并接口返回</h3>
                  <pre style={jsonPreStyle}>
{JSON.stringify(uploadResult, null, 2)}
                  </pre>
                </div>
              )}
              {inferenceResult && (
                <div style={jsonCardStyle}>
                  <h3 style={jsonTitleStyle}>🎯 预测接口返回</h3>
                  <pre style={jsonPreStyle}>
{JSON.stringify(inferenceResult, null, 2)}
                  </pre>
                </div>
              )}
            </div>
          </div>
        )}

        {/* 页脚 */}
        <div style={footerStyle}>
          © 2025 视频动作预测平台 | 分片上传 | 视频预览 | JSON 结果 + 历史记录
        </div>
      </div>
    </div>
  );
};

//////////////////// 样式 ////////////////////

const pageOuterStyle = {
  width: '100%',
  minHeight: '100vh',
  backgroundColor: '#f5f7fa',
  display: 'flex',
  justifyContent: 'center',
  padding: '24px 0'
};

const containerStyle = {
  width: '100%',
  maxWidth: '1100px',
  padding: '0 16px',
  fontFamily: '"Inter", "Helvetica Neue", Arial, sans-serif',
  color: '#2d3748'
};

const headerStyle = {
  textAlign: 'center',
  marginBottom: '24px'
};

const titleStyle = {
  margin: 0,
  fontSize: '26px',
  fontWeight: 600
};

const subtitleStyle = {
  marginTop: '8px',
  fontSize: '14px',
  color: '#718096'
};

// 上方主区域：左上传/预览 + 右历史
const mainContentStyle = {
  display: 'flex',
  alignItems: 'stretch',   // ⭐ 关键改这里
  gap: '20px'
};

// 左侧：固定宽度，视频宽度跟着它
const uploadCardStyle = {
  width: '640px', // ⭐ 视频宽度始终不变的关键
  flexShrink: 0,
  backgroundColor: '#fff',
  borderRadius: '12px',
  padding: '20px',
  boxShadow: '0 2px 8px rgba(0,0,0,0.05)'
};

const cardTitleStyle = {
  margin: 0,
  marginBottom: '16px',
  fontSize: '18px',
  fontWeight: 600
};

const fileSelectAreaStyle = { marginBottom: '16px' };
const fileInputStyle = { display: 'none' };

const fileLabelStyle = {
  display: 'inline-flex',
  alignItems: 'center',
  padding: '10px 18px',
  backgroundColor: '#4299e1',
  color: '#fff',
  borderRadius: '8px',
  cursor: 'pointer',
  fontSize: '14px',
  fontWeight: 500
};

// 视频预览
const videoPreviewContainerStyle = {
  marginBottom: '16px',
  padding: '12px',
  backgroundColor: '#f7fafc',
  borderRadius: '8px',
  border: '1px solid #e2e8f0'
};

// ⭐ 视频宽度固定在卡片内，不随页面宽度变化
const videoWrapperStyle = {
  width: '100%',
  maxWidth: '100%',
  margin: '0 auto',
  borderRadius: '6px',
  overflow: 'hidden',
  backgroundColor: '#000'
};

const videoStyle = {
  display: 'block',
  width: '100%',
  height: 'auto'
};

const previewHintStyle = {
  marginTop: '8px',
  fontSize: '12px',
  color: '#718096'
};

const messageStyle = {
  minHeight: '24px',
  fontSize: '14px',
  marginBottom: '12px',
  padding: '8px 10px',
  backgroundColor: '#f7fafc',
  borderRadius: '6px',
  color: '#4a5568'
};

// 进度条
const progressContainerStyle = { marginBottom: '12px' };

const progressBarBgStyle = {
  height: '8px',
  backgroundColor: '#e2e8f0',
  borderRadius: '999px',
  overflow: 'hidden'
};

const progressBarFillStyle = {
  height: '100%',
  backgroundColor: '#48bb78',
  borderRadius: '999px',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'flex-end',
  transition: 'width 0.2s ease'
};

const progressTextStyle = {
  fontSize: '10px',
  color: '#fff',
  paddingRight: '6px'
};

const progressDetailStyle = {
  marginTop: '4px',
  fontSize: '12px',
  color: '#718096'
};

const buttonGroupStyle = {
  marginTop: '14px',
  display: 'flex',
  gap: '10px'
};

// 右侧历史记录卡片
const historyCardStyle = {
  flex: 1,
  backgroundColor: '#fff',
  borderRadius: '12px',
  padding: '20px',
  boxShadow: '0 2px 8px rgba(0,0,0,0.05)',
  minWidth: '0'
};

const historyHeaderStyle = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  marginBottom: '12px'
};

const historyLoadingStyle = {
  padding: '24px',
  fontSize: '14px',
  color: '#718096'
};

const emptyHistoryStyle = {
  padding: '24px',
  textAlign: 'center',
  color: '#718096'
};

const emptyHintStyle = {
  marginTop: '4px',
  fontSize: '12px',
  color: '#a0aec0'
};

// ⭐ 历史记录内部滚动，不让整个卡片无限变长
const historyListStyle = {
  display: 'flex',
  flexDirection: 'column',
  gap: '8px',
  maxHeight: '360px',      // 固定最大高度
  overflowY: 'auto',       // 在内部滚动
  paddingRight: '4px'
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
  gap: '8px'
};

const successTagStyle = {
  padding: '2px 8px',
  borderRadius: '999px',
  fontSize: '11px',
  backgroundColor: 'rgba(72,187,120,0.1)',
  color: '#48bb78'
};

const errorTagStyle = {
  padding: '2px 8px',
  borderRadius: '999px',
  fontSize: '11px',
  backgroundColor: 'rgba(229,62,62,0.1)',
  color: '#e53e3e'
};

const filenameStyle = {
  fontSize: '14px',
  color: '#2d3748'
};

const historyItemMetaStyle = {
  display: 'flex',
  alignItems: 'center',
  gap: '8px'
};

const timeStyle = {
  fontSize: '12px',
  color: '#718096'
};

const expandIconStyle = {
  fontSize: '12px',
  color: '#4299e1'
};

const historyItemDetailStyle = {
  marginTop: '8px'
};

const historyJsonPreStyle = {
  margin: 0,
  padding: '8px',
  backgroundColor: '#fff',
  borderRadius: '6px',
  border: '1px solid #e2e8f0',
  fontSize: '12px',
  maxHeight: '220px',
  overflow: 'auto'
};

// ⭐ 下方 JSON 总容器：宽度跟上面两块一致（100% 容器宽）
const jsonSectionStyle = {
  marginTop: '20px',
  padding: '16px',
  backgroundColor: '#fff',
  borderRadius: '12px',
  boxShadow: '0 2px 8px rgba(0,0,0,0.05)'
};

const jsonSectionTitleStyle = {
  margin: 0,
  marginBottom: '12px',
  fontSize: '18px',
  fontWeight: 600
};

// 内部用 flex，两个 JSON 卡并排放（有一个就占满）
const jsonSectionInnerStyle = {
  display: 'flex',
  gap: '16px',
  alignItems: 'flex-start',
  flexWrap: 'wrap'
};

const jsonCardStyle = {
  flex: 1,
  minWidth: '0',
  padding: '10px',
  backgroundColor: '#f7fafc',
  borderRadius: '8px',
  border: '1px solid #e2e8f0'
};

const jsonTitleStyle = {
  margin: 0,
  marginBottom: '6px',
  fontSize: '14px',
  fontWeight: 600
};

const jsonPreStyle = {
  margin: 0,
  padding: '8px',
  borderRadius: '6px',
  backgroundColor: '#fff',
  border: '1px solid #e2e8f0',
  fontSize: '12px',
  lineHeight: 1.4,
  maxHeight: '260px',
  overflow: 'auto'
};

const footerStyle = {
  marginTop: '16px',
  textAlign: 'center',
  fontSize: '12px',
  color: '#a0aec0'
};

export default VideoUpload;
