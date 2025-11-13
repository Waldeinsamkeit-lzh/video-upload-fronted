import React, { useState, useRef, useEffect } from 'react';

const VideoUpload = () => {
  // 核心状态
  const [file, setFile] = useState(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [message, setMessage] = useState('');
  const [uploadProgress, setUploadProgress] = useState(0);
  const [currentChunk, setCurrentChunk] = useState(0);

  // 上传 / 预测的 JSON 结果
  const [uploadResult, setUploadResult] = useState(null);        // FastAPI 上传/合并结果
  const [inferenceResult, setInferenceResult] = useState(null);  // SpringBoot 预测结果

  // 历史记录
  const [historyTasks, setHistoryTasks] = useState([]);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);
  const [expandedTaskId, setExpandedTaskId] = useState(null);

  // 视频预览
  const [videoPreviewUrl, setVideoPreviewUrl] = useState('');

  // 上传相关引用
  const totalChunksRef = useRef(0);
  const uploadIdRef = useRef('');
  const chunkSizeRef = useRef(5 * 1024 * 1024); // 5MB
  const abortControllerRef = useRef(null);

  const [topFixedHeight, setTopFixedHeight] = useState(420); // 上半部分固定高度
  const uploadCardRef = useRef(null);   

  // 服务地址
  const REMOTE_API_URL = 'http://120.55.94.127:8001';
  const SPRING_BOOT_URL = 'http://localhost:8080/api/v1/video-tasks/upload-video';
  const SPRING_BOOT_HISTORY_URL = 'http://localhost:8080/api/v1/video-tasks/history';

  // --------------------------
  // 按钮基础样式（className 用）
  // --------------------------
  const buttonStyles = `
    .primary-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      padding: 10px 20px;
      background-color: #409eff;
      color: #fff;
      border: none;
      border-radius: 4px;
      cursor: pointer;
      transition: all 0.2s ease;
      font-size: 14px;
    }
    .primary-btn:disabled {
      background-color: #a0aec0;
      cursor: not-allowed;
    }
    .primary-btn:not(:disabled):hover {
      background-color: #337ecc;
    }

    .cancel-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      padding: 10px 20px;
      background-color: #f5f5f5;
      color: #606266;
      border: none;
      border-radius: 4px;
      cursor: pointer;
      transition: all 0.2s ease;
      font-size: 14px;
    }
    .cancel-btn:disabled {
      background-color: #fafafa;
      color: #c0c4cc;
      cursor: not-allowed;
    }
    .cancel-btn:not(:disabled):hover {
      background-color: #e5e5e5;
    }

    .refresh-btn {
      display: inline-flex;
      align-items: center;
      padding: 6px 12px;
      background-color: #f5f7fa;
      color: #409eff;
      border: 1px solid #dcdfe6;
      border-radius: 4px;
      cursor: pointer;
      font-size: 12px;
    }
    .refresh-btn:disabled {
      color: #c0c4cc;
      cursor: not-allowed;
    }
    .refresh-btn:not(:disabled):hover {
      background-color: #ecf5ff;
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

  const formatFileSize = (bytes) => {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    if (bytes < 1024 * 1024 * 1024) return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
    return (bytes / (1024 * 1024 * 1024)).toFixed(1) + ' GB';
  };

  // --------------------------
  // 文件选择
  // --------------------------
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

    // 清理上一轮状态
    setUploadResult(null);
    setInferenceResult(null);
    setUploadProgress(0);
    setCurrentChunk(0);
    totalChunksRef.current = 0;
    uploadIdRef.current = '';
  };

  // --------------------------
  // 同名视频校验
  // --------------------------
  const checkDuplicateVideo = async () => {
    try {
      setMessage(`🔍 正在校验是否存在同名视频：${file.name}...`);
      const response = await fetch(
        `${REMOTE_API_URL}/check/video-exists?filename=${encodeURIComponent(file.name)}`
      );
      if (!response.ok) throw new Error('校验同名视频失败');

      const checkResult = await response.json();

      if (checkResult.exists) {
        setMessage('✅ 已存在同名视频，直接调用预测接口...');
        // 已有视频，直接预测
        const inference = await callSpringBootInference(checkResult.video_path);
        setUploadResult(checkResult);
        if (inference) setInferenceResult(inference);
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

  // --------------------------
  // SpringBoot 预测
  // --------------------------
  const callSpringBootInference = async (videoPath) => {
    try {
      setMessage('🔄 正在调用后端接口进行预测...');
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
      const data = await response.json();

      setUploadResult(data);
      setMessage(`✅ 上传成功！合并后的视频路径：${data.video_path}`);

      const inference = await callSpringBootInference(data.video_path);
      if (inference) setInferenceResult(inference);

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
    abortControllerRef.current = new AbortController();
    setUploadResult(null);
    setInferenceResult(null);
    setUploadProgress(0);
    setCurrentChunk(0);

    try {
      const hasDuplicate = await checkDuplicateVideo();
      if (hasDuplicate) return;

      const initOk = await initUpload();
      if (!initOk) return;

      setIsUploading(true);
      const uploadOk = await uploadAllChunks();
      if (!uploadOk) return;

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

  const toggleTaskDetail = (id) => {
    setExpandedTaskId(expandedTaskId === id ? null : id);
  };
  const handleVideoLoaded = () => {
    if (uploadCardRef.current) {
      setTopFixedHeight(uploadCardRef.current.offsetHeight);
    }
  };

  // --------------------------
  // JSX
  // --------------------------
  return (
    <div style={containerStyle}>
      <style>{buttonStyles}</style>

      {/* 标题 */}
      <div style={headerStyle}>
        <h1 style={titleStyle}>📹 视频动作预测平台</h1>
        <p style={subtitleStyle}>分片上传 · 视频预览 · JSON 结果展示 · 历史记录</p>
      </div>

      {/* 上方：左上传 / 右历史 */}
      <div style={topRowStyle}>
        {/* 左：上传 + 视频预览 */}
        <div style={uploadCardStyle} ref={uploadCardRef}>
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

          {/* 视频预览 */}
          {videoPreviewUrl && (
            <div style={videoPreviewContainerStyle}>
              <video
                src={videoPreviewUrl}
                controls
                muted
                style={videoStyle}
                onLoadedMetadata={handleVideoLoaded}
              >
                您的浏览器不支持 HTML5 视频播放
              </video>
              <p style={previewHintStyle}>
                提示：预览仅使用本地临时文件，上传后后端才会进行预测。
              </p>
            </div>
          )}

          {/* 消息提示 */}
          <div style={messageStyle}>{message}</div>

          {/* 进度条 */}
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
              {isProcessing ? '处理中…' : '一键上传并预测'}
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

        {/* 右：历史记录（高度固定，内部滚动） */}
        <div style={historyCardStyle}>
          <div style={historyHeaderStyle}>
            <h2 style={cardTitleStyle}>历史任务记录</h2>
            <button
              className="refresh-btn"
              onClick={fetchHistoryTasks}
              disabled={isLoadingHistory}
            >
              {isLoadingHistory ? '加载中…' : '刷新'}
            </button>
          </div>

          {isLoadingHistory ? (
            <div style={historyLoadingStyle}>正在加载历史记录...</div>
          ) : historyTasks.length === 0 ? (
            <div style={emptyHistoryStyle}>
              <p>暂无历史任务记录</p>
              <p style={emptyHintStyle}>上传视频并预测后，将在这里显示历史记录</p>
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
                        style={task.status === 'SUCCESS' ? successTagStyle : errorTagStyle}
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
                        <span style={detailValueStyle}>{task.videoPath || '无'}</span>
                      </div>
                      <div style={detailRowStyle}>
                        <span style={detailLabelStyle}>预测结果（原始）：</span>
                        <span style={detailValueStyle}>
                          {task.predictions || '无'}
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* 下方：JSON 显示区（宽度 = 上面两列总宽度） */}
      <div style={jsonRowStyle}>
        <div style={jsonCardStyle}>
          <h3 style={jsonCardTitleStyle}>上传 / 合并接口返回</h3>
          <pre style={jsonPreStyle}>
            {uploadResult ? JSON.stringify(uploadResult, null, 2) : '暂无数据'}
          </pre>
        </div>

        <div style={jsonCardStyle}>
          <h3 style={jsonCardTitleStyle}>预测接口返回</h3>
          <pre style={jsonPreStyle}>
            {inferenceResult ? JSON.stringify(inferenceResult, null, 2) : '暂无数据'}
          </pre>
        </div>
      </div>

      {/* 页脚 */}
      <div style={footerStyle}>
        <p>© 2025 视频动作预测平台 | 分片大小：5MB | 支持格式：MP4</p>
      </div>
    </div>
  );
};

/* ---------------- 样式 ---------------- */

const containerStyle = {
  maxWidth: '1200px',
  margin: '0 auto',
  padding: '24px 16px',
  fontFamily: '"PingFang SC", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
  color: '#303133',
  backgroundColor: '#f5f7fa',
  minHeight: '100vh'
};

const headerStyle = {
  textAlign: 'center',
  marginBottom: '24px'
};

const titleStyle = {
  fontSize: '24px',
  margin: '0 0 8px 0',
  fontWeight: 600
};

const subtitleStyle = {
  fontSize: '13px',
  margin: 0,
  color: '#909399'
};

// 上半部分：左右 2 列
const topRowStyle = {
  display: 'grid',
  gridTemplateColumns: '2fr 1.3fr',
  gap: '24px',
  alignItems: 'stretch', // 关键：让两个容器高度同步,
  marginBottom: '24px'
};

const uploadCardStyle = {
  backgroundColor: '#fff',
  borderRadius: '8px',
  padding: '20px',
  boxShadow: '0 1px 3px rgba(0, 0, 0, 0.08)',
  minHeight: '420px',
  boxSizing: 'border-box'
};

const historyCardStyle = {
  backgroundColor: '#fff',
  borderRadius: '8px',
  padding: '20px',
  boxShadow: '0 1px 3px rgba(0, 0, 0, 0.08)',
  height: '420px',            // 固定高度，无论是否有视频都不变
  boxSizing: 'border-box',
  display: 'flex',
  flexDirection: 'column'
};

const cardTitleStyle = {
  fontSize: '16px',
  margin: '0 0 16px 0',
  fontWeight: 600
};

const fileSelectAreaStyle = { marginBottom: '16px' };
const fileInputStyle = { display: 'none' };

const fileLabelStyle = {
  display: 'inline-block',
  padding: '8px 16px',
  backgroundColor: '#409eff',
  color: '#fff',
  borderRadius: '4px',
  cursor: 'pointer',
  fontSize: '14px'
};

// 视频预览区域
const videoPreviewContainerStyle = {
  marginTop: '12px',
  padding: '12px',
  backgroundColor: '#f5f7fa',
  borderRadius: '4px'
};

const videoStyle = {
  width: '720px',      // 固定宽度
  maxWidth: '100%',    // 防止屏幕太窄溢出
  display: 'block',
  margin: '0 auto',
  backgroundColor: '#000'
};

const previewHintStyle = {
  fontSize: '12px',
  color: '#909399',
  marginTop: '8px'
};

// 消息提示
const messageStyle = {
  marginTop: '12px',
  padding: '8px 12px',
  backgroundColor: '#f5f7fa',
  borderRadius: '4px',
  fontSize: '13px',
  color: '#606266',
  minHeight: '32px',
  boxSizing: 'border-box'
};

// 进度条
const progressContainerStyle = {
  marginTop: '12px'
};

const progressBarBgStyle = {
  height: '8px',
  backgroundColor: '#ebeef5',
  borderRadius: '4px',
  overflow: 'hidden'
};

const progressBarFillStyle = {
  height: '100%',
  backgroundColor: '#67c23a',
  borderRadius: '4px',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'flex-end',
  transition: 'width 0.3s ease'
};

const progressTextStyle = {
  fontSize: '10px',
  color: '#fff',
  paddingRight: '4px'
};

const progressDetailStyle = {
  fontSize: '12px',
  color: '#909399',
  marginTop: '6px'
};

const buttonGroupStyle = {
  marginTop: '16px',
  display: 'flex',
  gap: '12px'
};

// 历史记录
const historyHeaderStyle = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  marginBottom: '8px'
};

const historyLoadingStyle = {
  flex: 1,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  fontSize: '13px',
  color: '#909399'
};

const emptyHistoryStyle = {
  flex: 1,
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
  fontSize: '13px',
  color: '#909399'
};

const emptyHintStyle = {
  fontSize: '12px',
  marginTop: '4px'
};

const historyListStyle = {
  flex: 1,
  overflowY: 'auto',
  marginTop: '8px',
  paddingRight: '4px'
};

const historyItemStyle = {
  padding: '8px 10px',
  borderRadius: '4px',
  backgroundColor: '#f5f7fa',
  marginBottom: '8px',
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
  padding: '2px 8px',
  borderRadius: '10px',
  fontSize: '12px',
  backgroundColor: '#f0f9eb',
  color: '#67c23a'
};

const errorTagStyle = {
  padding: '2px 8px',
  borderRadius: '10px',
  fontSize: '12px',
  backgroundColor: '#fef0f0',
  color: '#f56c6c'
};

const filenameStyle = {
  fontSize: '13px',
  color: '#303133'
};

const historyItemMetaStyle = {
  display: 'flex',
  alignItems: 'center',
  gap: '8px',
  fontSize: '12px',
  color: '#909399'
};

const timeStyle = { };
const expandIconStyle = { fontSize: '12px' };

const historyItemDetailStyle = {
  marginTop: '6px',
  paddingTop: '6px',
  borderTop: '1px solid #e4e7ed'
};

const detailRowStyle = {
  marginBottom: '4px'
};

const detailLabelStyle = {
  fontSize: '12px',
  color: '#909399',
  marginRight: '4px'
};

const detailValueStyle = {
  fontSize: '12px',
  color: '#606266',
  wordBreak: 'break-all'
};

// JSON 区域
const jsonRowStyle = {
  display: 'flex',
  gap: '24px',
  marginBottom: '24px'
};

const jsonCardStyle = {
  flex: 1,
  backgroundColor: '#fff',
  borderRadius: '8px',
  padding: '16px',
  boxShadow: '0 1px 3px rgba(0, 0, 0, 0.08)',
  boxSizing: 'border-box'
};

const jsonCardTitleStyle = {
  margin: '0 0 10px 0',
  fontSize: '14px',
  fontWeight: 600
};

const jsonPreStyle = {
  margin: 0,
  padding: '10px',
  borderRadius: '4px',
  backgroundColor: '#f5f7fa',
  fontSize: '12px',
  lineHeight: 1.5,
  maxHeight: '260px',
  overflow: 'auto'
};

// 页脚
const footerStyle = {
  textAlign: 'center',
  fontSize: '12px',
  color: '#909399',
  paddingBottom: '12px'
};

export default VideoUpload;
