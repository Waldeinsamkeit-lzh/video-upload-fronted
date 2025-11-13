import React, { useState, useRef, useEffect } from "react";

const VideoUpload = () => {
  // 核心状态
  const [file, setFile] = useState(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [message, setMessage] = useState("");

  // 上传进度
  const [uploadProgress, setUploadProgress] = useState(0);
  const [currentChunk, setCurrentChunk] = useState(0);

  // 结果 JSON
  const [uploadResult, setUploadResult] = useState(null);      // FastAPI 上传 / 合并
  const [inferenceResult, setInferenceResult] = useState(null); // SpringBoot 预测结果

  // 视频预览
  const [videoPreviewUrl, setVideoPreviewUrl] = useState("");
  const videoRef = useRef(null);

  // 历史记录
  const [historyTasks, setHistoryTasks] = useState([]);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);
  const [expandedTaskId, setExpandedTaskId] = useState(null);

  // 上传引用
  const totalChunksRef = useRef(0);
  const uploadIdRef = useRef("");
  const chunkSizeRef = useRef(5 * 1024 * 1024); // 5MB
  const abortControllerRef = useRef(null);

  // 服务地址
  const REMOTE_API_URL = "http://120.55.94.127:8001";
  const SPRING_BOOT_URL =
    "http://localhost:8080/api/v1/video-tasks/upload-video";
  const SPRING_BOOT_HISTORY_URL =
    "http://localhost:8080/api/v1/video-tasks/history";

  // --------------------------
  // 全局按钮样式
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
      font-size: 14px;
      transition: all 0.2s ease;
    }
    .primary-btn:disabled {
      background-color: #a0aec0;
      cursor: not-allowed;
      box-shadow: none;
      transform: none;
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
      font-size: 14px;
      transition: all 0.2s ease;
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
      background-color: #ecf5ff;
      color: #409eff;
      border: none;
      border-radius: 4px;
      cursor: pointer;
      font-size: 13px;
      transition: all 0.2s ease;
    }
    .refresh-btn:disabled {
      color: #a0aec0;
      cursor: not-allowed;
    }
    .refresh-btn:not(:disabled):hover {
      background-color: #d9ecff;
    }

    @keyframes spin {
      0% { transform: rotate(0deg); }
      100% { transform: rotate(360deg); }
    }
  `;

  // --------------------------
  // 工具函数
  // --------------------------
  const formatFileSize = (bytes) => {
    if (bytes < 1024) return bytes + " B";
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
    if (bytes < 1024 * 1024 * 1024)
      return (bytes / (1024 * 1024)).toFixed(1) + " MB";
    return (bytes / (1024 * 1024 * 1024)).toFixed(1) + " GB";
  };

  const formatDateTime = (dateStr) => {
    if (!dateStr) return "无";
    const date = new Date(dateStr);
    return date.toLocaleString("zh-CN", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  };

  // --------------------------
  // 历史记录
  // --------------------------
  const fetchHistoryTasks = async () => {
    setIsLoadingHistory(true);
    try {
      const response = await fetch(SPRING_BOOT_HISTORY_URL, {
        method: "GET",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
      });

      if (!response.ok) {
        const error = await response.text().catch(() => "未知错误");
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

  // --------------------------
  // 文件选择
  // --------------------------
  const handleFileSelect = (e) => {
    const selected = e.target.files[0];
    if (!selected) return;

    if (selected.type !== "video/mp4") {
      setMessage("❌ 请选择 MP4 格式的视频文件！");
      setFile(null);
      setVideoPreviewUrl("");
      setUploadResult(null);
      setInferenceResult(null);
      setUploadProgress(0);
      setCurrentChunk(0);
      return;
    }

    setFile(selected);
    const previewUrl = URL.createObjectURL(selected);
    setVideoPreviewUrl(previewUrl);
    setMessage(
      `✅ 已选择文件：${selected.name}（大小：${formatFileSize(selected.size)}）`
    );

    // 清空上一次结果
    setUploadResult(null);
    setInferenceResult(null);
    setUploadProgress(0);
    setCurrentChunk(0);
    totalChunksRef.current = 0;
    uploadIdRef.current = "";
  };

  // --------------------------
  // 同名视频校验
  // --------------------------
  const checkDuplicateVideo = async () => {
    try {
      setMessage(`🔍 正在校验是否存在同名视频：${file.name}...`);
      const response = await fetch(
        `${REMOTE_API_URL}/check/video-exists?filename=${encodeURIComponent(
          file.name
        )}`
      );
      if (!response.ok) throw new Error("校验同名视频失败");

      const checkResult = await response.json();

      if (checkResult.exists) {
        setMessage("✅ 已存在同名视频，直接调用预测接口...");
        setUploadResult(checkResult);

        const inference = await callSpringBootInference(checkResult.video_path);
        if (inference) {
          setInferenceResult(inference);
        }
        fetchHistoryTasks();
        return true;
      }

      setMessage("🔍 未找到同名视频，开始分片上传...");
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
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          filename: file.name,
          total_size: file.size,
          chunk_size: chunkSizeRef.current,
        }),
      });

      if (!response.ok) throw new Error("初始化上传失败");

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
    formData.append("file", chunkBlob);
    formData.append("upload_id", uploadIdRef.current);
    formData.append("chunk_index", chunkIndex);

    try {
      const response = await fetch(`${REMOTE_API_URL}/upload/chunk`, {
        method: "POST",
        body: formData,
        signal: abortControllerRef.current?.signal,
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({
          detail: "未知错误",
        }));
        throw new Error(`分片 ${chunkIndex} 上传失败：${errData.detail}`);
      }

      const progress = Math.round(
        ((chunkIndex + 1) / totalChunksRef.current) * 100
      );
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
        setMessage("⚠️ 上传已取消");
        return false;
      }
      const ok = await uploadSingleChunk(i);
      if (!ok) return false;
    }
    return true;
  };

  // --------------------------
  // 合并 + 调用预测
  // --------------------------
  const completeUpload = async () => {
    try {
      const response = await fetch(`${REMOTE_API_URL}/upload/complete`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ upload_id: uploadIdRef.current }),
      });

      if (!response.ok) throw new Error("合并文件失败");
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

  // --------------------------
  // SpringBoot 预测接口
  // --------------------------
  const callSpringBootInference = async (videoPath) => {
    try {
      setMessage("🔄 正在调用后端预测接口...");
      const formData = new FormData();
      formData.append("videoPath", videoPath);

      const response = await fetch(SPRING_BOOT_URL, {
        method: "POST",
        body: formData,
        credentials: "include",
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({
          message: "预测接口返回异常",
        }));
        throw new Error(errorData.message || `HTTP错误：${response.status}`);
      }

      const result = await response.json();
      setMessage("🎉 预测完成！");
      return result;
    } catch (err) {
      setMessage(`❌ 预测失败：${err.message}`);
      return null;
    }
  };

  // --------------------------
  // 一键上传并预测
  // --------------------------
  const handleUpload = async () => {
    if (!file) {
      setMessage("❌ 请先选择视频文件！");
      return;
    }

    setIsProcessing(true);
    setIsUploading(false);
    setUploadProgress(0);
    setCurrentChunk(0);
    setUploadResult(null);
    setInferenceResult(null);

    abortControllerRef.current = new AbortController();

    try {
      const hasDuplicate = await checkDuplicateVideo();
      if (hasDuplicate) return;

      const initOk = await initUpload();
      if (!initOk) return;

      setIsUploading(true);
      const allOk = await uploadAllChunks();
      if (!allOk) return;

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
      setMessage("⚠️ 正在取消上传...");
    }
  };

  const toggleTaskDetail = (taskId) => {
    setExpandedTaskId(expandedTaskId === taskId ? null : taskId);
  };

  // --------------------------
  // JSX
  // --------------------------
  return (
    <div style={containerStyle}>
      <style>{buttonStyles}</style>

      {/* 顶部标题 */}
      <header style={headerStyle}>
        <div style={headerTitleRowStyle}>
          <span style={logoIconStyle}>📹</span>
          <h1 style={titleStyle}>视频动作预测平台</h1>
        </div>
        <p style={subtitleStyle}>
          分片上传 · 视频预览 · JSON 结果展示 · 历史记录
        </p>
      </header>

      {/* 上：上传 + 历史记录 */}
      <div style={mainContentStyle}>
        {/* 左：上传 & 预览 */}
        <section style={uploadCardStyle}>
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

          {/* 视频预览（宽度保持不变） */}
          {videoPreviewUrl && (
            <div style={videoPreviewContainerStyle}>
              <div style={videoWrapperStyle}>
                <video
                  ref={videoRef}
                  src={videoPreviewUrl}
                  controls
                  muted
                  playsInline
                  style={videoStyle}
                >
                  您的浏览器不支持 HTML5 视频播放
                </video>
              </div>
              <p style={previewHintStyle}>
                提示：预览视频为本地临时文件，上传后后端才会进行预测。
              </p>
            </div>
          )}

          {/* 消息 & 进度 */}
          <div style={messageStyle}>{message}</div>

          {isUploading && (
            <div style={progressContainerStyle}>
              <div style={progressBarBgStyle}>
                <div
                  style={{
                    ...progressBarFillStyle,
                    width: `${uploadProgress}%`,
                  }}
                >
                  <span style={progressTextStyle}>{uploadProgress}%</span>
                </div>
              </div>
              <div style={progressDetailStyle}>
                分片进度：{currentChunk}/{totalChunksRef.current} | 已上传：
                {formatFileSize(currentChunk * chunkSizeRef.current)}
              </div>
            </div>
          )}

          {/* 操作按钮 */}
          <div style={buttonGroupStyle}>
            <button
              className="primary-btn"
              onClick={handleUpload}
              disabled={!file || isProcessing}
            >
              {isProcessing ? "处理中..." : "一键上传并预测"}
            </button>
            <button
              className="cancel-btn"
              onClick={handleCancel}
              disabled={!isUploading}
            >
              取消上传
            </button>
          </div>
        </section>

        {/* 右：历史记录 */}
        <section style={historyCardStyle}>
          <div style={historyHeaderStyle}>
            <h2 style={cardTitleStyle}>历史任务记录</h2>
            <button
              className="refresh-btn"
              onClick={fetchHistoryTasks}
              disabled={isLoadingHistory}
            >
              {isLoadingHistory ? "加载中..." : "刷新"}
            </button>
          </div>

          {isLoadingHistory ? (
            <div style={historyLoadingStyle}>正在加载历史记录...</div>
          ) : historyTasks.length === 0 ? (
            <div style={emptyHistoryStyle}>
              <p>暂无历史任务记录</p>
              <p style={emptyHintStyle}>上传视频并预测后，这里将显示历史记录</p>
            </div>
          ) : (
            <div style={historyListStyle}>
              {historyTasks.map((task) => (
                <div
                  key={task.id}
                  style={historyItemStyle}
                  onClick={() => toggleTaskDetail(task.id)}
                >
                  <div style={historyItemHeaderStyle}>
                    <div style={historyItemTitleStyle}>
                      <span
                        style={
                          task.status === "SUCCESS"
                            ? successTagStyle
                            : errorTagStyle
                        }
                      >
                        {task.status === "SUCCESS" ? "成功" : "失败"}
                      </span>
                      <span style={filenameStyle}>{task.videoName}</span>
                    </div>
                    <div style={historyItemMetaStyle}>
                      <span style={timeStyle}>
                        {formatDateTime(task.createTime)}
                      </span>
                      <span style={expandIconStyle}>
                        {expandedTaskId === task.id ? "▼" : "►"}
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
                          {task.videoPath || "无"}
                        </span>
                      </div>
                      <div style={detailRowStyle}>
                        <span style={detailLabelStyle}>特征文件路径：</span>
                        <span style={detailValueStyle}>
                          {task.npyPath || "无"}
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* 下：接口返回 JSON（占据与上方两列相同的总宽度） */}
      <section style={jsonSectionWrapperStyle}>
        <h2 style={jsonSectionTitleStyle}>接口返回 JSON</h2>
        <div style={jsonColumnsStyle}>
          {/* 左：上传 / 合并接口 */}
          <div style={jsonCardStyle}>
            <div style={jsonCardHeaderStyle}>
              <span role="img" aria-label="upload">
                📁
              </span>
              <span style={{ marginLeft: 6 }}>上传 / 合并接口返回</span>
            </div>
            <div style={jsonContentStyle}>
              {uploadResult ? (
                <pre style={jsonPreStyle}>
                  {JSON.stringify(uploadResult, null, 2)}
                </pre>
              ) : (
                <span style={jsonEmptyTextStyle}>暂无数据</span>
              )}
            </div>
          </div>

          {/* 右：预测接口 */}
          <div style={jsonCardStyle}>
            <div style={jsonCardHeaderStyle}>
              <span role="img" aria-label="predict">
                🎯
              </span>
              <span style={{ marginLeft: 6 }}>预测接口返回</span>
            </div>
            <div style={jsonContentStyle}>
              {inferenceResult ? (
                <pre style={jsonPreStyle}>
                  {JSON.stringify(inferenceResult, null, 2)}
                </pre>
              ) : (
                <span style={jsonEmptyTextStyle}>暂无数据</span>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 页脚 */}
      <footer style={footerStyle}>
        © 2025 视频动作预测平台 · 分片大小：5MB · 支持格式：MP4
      </footer>
    </div>
  );
};

/* ---------------- 样式 ---------------- */

const containerStyle = {
  maxWidth: "1200px",
  margin: "0 auto",
  padding: "16px 24px 32px",
  fontFamily: '"Helvetica Neue", Arial, sans-serif',
  backgroundColor: "#f5f7fa",
};

const headerStyle = {
  textAlign: "center",
  marginBottom: "20px",
};

const headerTitleRowStyle = {
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  gap: "8px",
};

const logoIconStyle = {
  fontSize: "20px",
};

const titleStyle = {
  color: "#303133",
  fontSize: "22px",
  margin: 0,
  fontWeight: 600,
};

const subtitleStyle = {
  color: "#909399",
  fontSize: "13px",
  marginTop: "6px",
};

const mainContentStyle = {
  display: "grid",
  gridTemplateColumns: "minmax(0, 3fr) minmax(0, 2fr)", // 左右两列占满整行
  gap: "16px",
  alignItems: "stretch",
  marginBottom: "20px",
};

const uploadCardStyle = {
  backgroundColor: "#fff",
  borderRadius: "8px",
  padding: "16px",
  boxShadow: "0 2px 8px rgba(0,0,0,0.05)",
  display: "flex",
  flexDirection: "column",
};

const historyCardStyle = {
  backgroundColor: "#fff",
  borderRadius: "8px",
  padding: "16px",
  boxShadow: "0 2px 8px rgba(0,0,0,0.05)",
  display: "flex",
  flexDirection: "column",
  minWidth: 0,
};

const cardTitleStyle = {
  fontSize: "16px",
  color: "#303133",
  margin: 0,
  fontWeight: 600,
};

const fileSelectAreaStyle = {
  marginTop: "12px",
  marginBottom: "12px",
};

const fileInputStyle = {
  display: "none",
};

const fileLabelStyle = {
  display: "inline-block",
  padding: "8px 16px",
  backgroundColor: "#409eff",
  color: "#fff",
  borderRadius: "4px",
  fontSize: "14px",
  cursor: "pointer",
};

const videoPreviewContainerStyle = {
  marginBottom: "12px",
};

const videoWrapperStyle = {
  maxWidth: "640px", // 视频区域最大 640px，始终保持一致
  margin: "0 auto",
  borderRadius: "4px",
  overflow: "hidden",
  boxShadow: "0 2px 8px rgba(0,0,0,0.15)",
};

const videoStyle = {
  width: "100%",
  display: "block",
  backgroundColor: "#000",
};

const previewHintStyle = {
  marginTop: "6px",
  fontSize: "12px",
  color: "#909399",
};

const messageStyle = {
  minHeight: "26px",
  fontSize: "13px",
  lineHeight: 1.6,
  margin: "8px 0 12px",
  color: "#606266",
  backgroundColor: "#f5f7fa",
  borderRadius: "4px",
  padding: "6px 8px",
};

const progressContainerStyle = {
  marginBottom: "12px",
};

const progressBarBgStyle = {
  width: "100%",
  height: "8px",
  backgroundColor: "#ebeef5",
  borderRadius: "4px",
  overflow: "hidden",
};

const progressBarFillStyle = {
  height: "100%",
  backgroundColor: "#67c23a",
  borderRadius: "4px",
  display: "flex",
  alignItems: "center",
  justifyContent: "flex-end",
  transition: "width 0.3s ease",
};

const progressTextStyle = {
  fontSize: "11px",
  color: "#fff",
  paddingRight: "6px",
};

const progressDetailStyle = {
  marginTop: "4px",
  fontSize: "12px",
  color: "#909399",
};

const buttonGroupStyle = {
  display: "flex",
  gap: "10px",
  marginTop: "8px",
};

// 历史记录
const historyHeaderStyle = {
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  marginBottom: "10px",
};

const historyLoadingStyle = {
  flex: 1,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  fontSize: "13px",
  color: "#909399",
};

const emptyHistoryStyle = {
  flex: 1,
  textAlign: "center",
  fontSize: "13px",
  color: "#909399",
};

const emptyHintStyle = {
  marginTop: "4px",
  fontSize: "12px",
  color: "#c0c4cc",
};

const historyListStyle = {
  flex: 1,
  overflowY: "auto",
  maxHeight: "420px",
  paddingRight: "4px",
};

const historyItemStyle = {
  padding: "8px 10px",
  backgroundColor: "#f5f7fa",
  borderRadius: "6px",
  marginBottom: "8px",
  cursor: "pointer",
};

const historyItemHeaderStyle = {
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
};

const historyItemTitleStyle = {
  display: "flex",
  alignItems: "center",
  gap: "6px",
};

const successTagStyle = {
  padding: "2px 8px",
  borderRadius: "10px",
  backgroundColor: "rgba(103, 194, 58, 0.15)",
  color: "#67c23a",
  fontSize: "11px",
};

const errorTagStyle = {
  padding: "2px 8px",
  borderRadius: "10px",
  backgroundColor: "rgba(245, 108, 108, 0.15)",
  color: "#f56c6c",
  fontSize: "11px",
};

const filenameStyle = {
  fontSize: "13px",
  color: "#303133",
};

const historyItemMetaStyle = {
  display: "flex",
  alignItems: "center",
  gap: "6px",
};

const timeStyle = {
  fontSize: "11px",
  color: "#909399",
};

const expandIconStyle = {
  fontSize: "11px",
  color: "#409eff",
};

const historyItemDetailStyle = {
  marginTop: "6px",
  paddingTop: "6px",
  borderTop: "1px solid #e4e7ed",
};

const detailRowStyle = {
  marginBottom: "4px",
};

const detailLabelStyle = {
  fontSize: "12px",
  color: "#909399",
};

const detailValueStyle = {
  fontSize: "12px",
  color: "#303133",
  wordBreak: "break-all",
};

// JSON 区域
const jsonSectionWrapperStyle = {
  backgroundColor: "#fff",
  borderRadius: "8px",
  padding: "14px 16px 16px",
  boxShadow: "0 2px 8px rgba(0,0,0,0.05)",
  marginBottom: "20px",
};

const jsonSectionTitleStyle = {
  margin: 0,
  marginBottom: "10px",
  fontSize: "15px",
  fontWeight: 600,
  color: "#303133",
};

const jsonColumnsStyle = {
  display: "grid",
  gridTemplateColumns: "1fr 1fr",
  gap: "12px",
};

const jsonCardStyle = {
  borderRadius: "6px",
  border: "1px solid #ebeef5",
  backgroundColor: "#f9fafc",
  display: "flex",
  flexDirection: "column",
  minHeight: "180px",
};

const jsonCardHeaderStyle = {
  padding: "6px 10px",
  borderBottom: "1px solid #ebeef5",
  fontSize: "13px",
  color: "#606266",
  display: "flex",
  alignItems: "center",
};

const jsonContentStyle = {
  padding: "8px",
  flex: 1,
  overflowX: "auto",
  overflowY: "auto",
};

const jsonPreStyle = {
  margin: 0,
  fontSize: "12px",
  lineHeight: 1.5,
  whiteSpace: "pre",
};

const jsonEmptyTextStyle = {
  fontSize: "12px",
  color: "#c0c4cc",
};

// 页脚
const footerStyle = {
  textAlign: "center",
  fontSize: "12px",
  color: "#909399",
};

export default VideoUpload;
