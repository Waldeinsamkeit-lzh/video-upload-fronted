// import React, { useState, useRef, useEffect } from 'react';

// const VideoUpload = () => {
//   // 核心状态管理
//   const [file, setFile] = useState(null);
//   const [isProcessing, setIsProcessing] = useState(false);
//   const [isUploading, setIsUploading] = useState(false);
//   const [message, setMessage] = useState('');
//   const [uploadProgress, setUploadProgress] = useState(0);
//   const [currentChunk, setCurrentChunk] = useState(0);
//   const [isInferencing, setIsInferencing] = useState(false);

//   // 视频预览与预测结果
//   const [videoPreviewUrl, setVideoPreviewUrl] = useState('');
//   const [predictionResult, setPredictionResult] = useState([]);
//   const videoRef = useRef(null);
//   const [currentFramePrediction, setCurrentFramePrediction] = useState('');

//   // 历史记录
//   const [historyTasks, setHistoryTasks] = useState([]);
//   const [isLoadingHistory, setIsLoadingHistory] = useState(false);
//   const [expandedTaskId, setExpandedTaskId] = useState(null);

//   // 上传相关
//   const totalChunksRef = useRef(0);
//   const uploadIdRef = useRef('');
//   const chunkSizeRef = useRef(5 * 1024 * 1024); // 5MB
//   const abortControllerRef = useRef(null);

//   // 服务地址
//   const REMOTE_API_URL = 'http://120.55.94.127:8001';
//   const SPRING_BOOT_URL = 'http://localhost:8080/api/v1/video-tasks/upload-video';
//   const SPRING_BOOT_HISTORY_URL = 'http://localhost:8080/api/v1/video-tasks/history';

//   // 动作名称（中文）
//   const actionMapping = {
//     0: '背景',
//     1: '拆下接线盒',
//     2: '拆下弹簧总成及制动臂',
//     3: '拆下上压块和铁芯总成',
//     4: '维护铁芯总成和制动腔',
//     5: '安装铁芯并装回上压块',
//     6: '安装制动器本体',
//     7: '安装弹簧总成和制动臂',
//     8: '安装接线盒',
//     9: '呼叫确认无人',
//     10: '运行轿厢至顶层',
//     11: '切换到紧急制动',
//     12: '断电',
//     13: '确认铁芯动作灵活',
//     14: '紧固铁芯',
//     15: '松开锁紧螺栓',
//     16: '锁紧螺栓',
//     17: '拆下制动器',
//     18: '安装制动器',
//     19: '更换抱闸'
//   };

//   // 颜色（区分度较高）
//   const actionColors = {
//     0: '#f5f5f5',
//     1: '#1f77b4',
//     2: '#ff7f0e',
//     3: '#2ca02c',
//     4: '#d62728',
//     5: '#9467bd',
//     6: '#8c564b',
//     7: '#e377c2',
//     8: '#17becf',
//     9: '#bcbd22',
//     10: '#ff9896',
//     11: '#c5b0d5',
//     12: '#98df8a',
//     13: '#aec7e8',
//     14: '#f7b6d2',
//     15: '#dbdb8d',
//     16: '#9edae5',
//     17: '#c49c94',
//     18: '#fdd0a2',
//     19: '#2c3e50'
//   };

//   // 标准流程顺序（按你指定的动作）
//   const standardFlowOrder = [
//     12, // 断电
//     11, // 切换到紧急制动
//     1,  // 拆下接线盒
//     2,  // 拆下弹簧总成及制动臂
//     17, // 拆下制动器
//     3,  // 拆下上压块和铁芯总成
//     4,  // 维护铁芯总成和制动腔
//     5,  // 安装铁芯并装回上压块
//     18, // 安装制动器
//     13, // 确认铁芯动作灵活
//     7,  // 安装弹簧总成和制动臂
//     8   // 安装接线盒
//   ];

//   // 按钮基础样式
//   const buttonStyles = `
//     .primary-btn {
//       display: inline-flex;
//       align-items: center;
//       justify-content: center;
//       padding: 10px 20px;
//       background-color: #3182ce;
//       color: white;
//       border: none;
//       border-radius: 6px;
//       cursor: pointer;
//       font-size: 14px;
//       font-weight: 500;
//     }
//     .primary-btn:disabled {
//       background-color: #a0aec0;
//       cursor: not-allowed;
//     }

//     .cancel-btn {
//       display: inline-flex;
//       align-items: center;
//       justify-content: center;
//       padding: 10px 20px;
//       background-color: #edf2f7;
//       color: #4a5568;
//       border: none;
//       border-radius: 6px;
//       cursor: pointer;
//       font-size: 14px;
//       font-weight: 500;
//     }
//     .cancel-btn:disabled {
//       background-color: #f7fafc;
//       color: #a0aec0;
//       cursor: not-allowed;
//     }

//     .refresh-btn {
//       display: inline-flex;
//       align-items: center;
//       padding: 6px 14px;
//       background-color: #edf2f7;
//       color: #3182ce;
//       border: none;
//       border-radius: 6px;
//       cursor: pointer;
//       font-size: 13px;
//     }
//     .refresh-btn:disabled {
//       color: #a0aec0;
//       cursor: not-allowed;
//     }

//     @keyframes spin {
//       0% { transform: rotate(0deg); }
//       100% { transform: rotate(360deg); }
//     }
//   `;

//   // -------------------------- 历史记录 --------------------------
//   const fetchHistoryTasks = async () => {
//     setIsLoadingHistory(true);
//     setMessage('正在加载历史记录...');
//     try {
//       const response = await fetch(SPRING_BOOT_HISTORY_URL, {
//         method: 'GET',
//         credentials: 'include',
//         headers: { 'Content-Type': 'application/json' }
//       });

//       if (!response.ok) {
//         const error = await response.text().catch(() => '未知错误');
//         throw new Error(`HTTP ${response.status}：${error}`);
//       }
//       const data = await response.json();
//       setHistoryTasks(data);
//       setMessage(`成功加载 ${data.length} 条历史记录`);
//     } catch (err) {
//       setMessage(`历史记录加载失败：${err.message}`);
//       console.error('历史记录请求详情：', err);
//       setHistoryTasks([]);
//     } finally {
//       setIsLoadingHistory(false);
//     }
//   };

//   useEffect(() => {
//     fetchHistoryTasks();
//     return () => {
//       if (videoPreviewUrl) URL.revokeObjectURL(videoPreviewUrl);
//     };
//     // eslint-disable-next-line react-hooks/exhaustive-deps
//   }, []);

//   // -------------------------- 文件选择 --------------------------
//   const handleFileSelect = (e) => {
//     const selected = e.target.files[0];
//     if (selected) {
//       if (selected.type === 'video/mp4') {
//         setFile(selected);
//         const previewUrl = URL.createObjectURL(selected);
//         setVideoPreviewUrl(previewUrl);
//         setMessage(`✅ 已选择文件：${selected.name}（大小：${formatFileSize(selected.size)}）`);

//         setPredictionResult([]);
//         setCurrentFramePrediction('');
//         setUploadProgress(0);
//         setCurrentChunk(0);
//         totalChunksRef.current = 0;
//         uploadIdRef.current = '';
//       } else {
//         setMessage('❌ 请选择 MP4 格式的视频文件！');
//         setFile(null);
//         setVideoPreviewUrl('');
//         setPredictionResult([]);
//         setCurrentFramePrediction('');
//       }
//     }
//   };

//   const formatFileSize = (bytes) => {
//     if (bytes < 1024) return `${bytes} B`;
//     if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
//     if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
//     return `${(bytes / (1024 * 1024 * 1024)).toFixed(1)} GB`;
//   };

//   const formatDateTime = (dateStr) => {
//     if (!dateStr) return '无';
//     const date = new Date(dateStr);
//     return date.toLocaleString('zh-CN', {
//       year: 'numeric',
//       month: '2-digit',
//       day: '2-digit',
//       hour: '2-digit',
//       minute: '2-digit',
//       second: '2-digit'
//     });
//   };

//   // -------------------------- 同名视频校验 --------------------------
//   const checkDuplicateVideo = async () => {
//     try {
//       setMessage(`🔍 正在校验是否存在同名视频：${file.name}...`);
//       const response = await fetch(
//         `${REMOTE_API_URL}/check/video-exists?filename=${encodeURIComponent(file.name)}`
//       );
//       if (!response.ok) throw new Error('校验同名视频失败');

//       const checkResult = await response.json();

//       if (checkResult.exists) {
//         setMessage('✅ 已存在同名视频，直接进行预测...');
//         await callSpringBootInference(checkResult.video_path);
//         fetchHistoryTasks();
//         return true;
//       }
//       setMessage('🔍 未找到同名视频，开始分片上传...');
//       return false;
//     } catch (err) {
//       setMessage(`⚠️ 校验同名视频失败：${err.message}，将继续上传`);
//       return false;
//     }
//   };

//   // -------------------------- 分片上传 --------------------------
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
//       setMessage(
//         `✅ 初始化成功！共 ${totalChunksRef.current} 个分片，每个分片 ${formatFileSize(
//           chunkSizeRef.current
//         )}`
//       );
//       return true;
//     } catch (err) {
//       setMessage(`❌ 初始化失败：${err.message}`);
//       return false;
//     }
//   };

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
//         throw new Error(`分片 ${chunkIndex} 上传失败：${errData.detail}`);
//       }

//       const progress = Math.round(((chunkIndex + 1) / totalChunksRef.current) * 100);
//       setUploadProgress(progress);
//       setCurrentChunk(chunkIndex + 1);
//       setMessage(
//         `✅ 分片 ${chunkIndex + 1}/${totalChunksRef.current} 上传成功（${formatFileSize(
//           chunkBlob.size
//         )}）`
//       );
//       return true;
//     } catch (err) {
//       setMessage(`❌ 分片 ${chunkIndex} 上传失败：${err.message}`);
//       return false;
//     }
//   };

//   const uploadAllChunks = async () => {
//     for (let i = 0; i < totalChunksRef.current; i++) {
//       if (abortControllerRef.current?.signal.aborted) {
//         setMessage('⚠️ 上传已取消');
//         return false;
//       }
//       const success = await uploadSingleChunk(i);
//       if (!success) return false;
//     }
//     return true;
//   };

//   // -------------------------- SpringBoot 预测 --------------------------
//   const callSpringBootInference = async (videoPath) => {
//     try {
//       setIsInferencing(true);
//       setMessage('🔄 正在进行视频分割和动作预测...');

//       const formData = new FormData();
//       formData.append('videoPath', videoPath);

//       const response = await fetch(SPRING_BOOT_URL, {
//         method: 'POST',
//         body: formData,
//         credentials: 'include'
//       });

//       if (!response.ok) {
//         const errorData = await response.json().catch(() => ({ message: '预测接口返回异常' }));
//         throw new Error(errorData.message || `HTTP 错误：${response.status}`);
//       }

//       const result = await response.json();
//       if (result.predictions) {
//         const predictionsArray = JSON.parse(result.predictions);
//         setPredictionResult(predictionsArray);
//         setMessage('🎉 预测完成！已获取动作序列');
//       } else {
//         throw new Error('预测结果格式异常，未找到 predictions 字段');
//       }

//       fetchHistoryTasks();
//       return result;
//     } catch (err) {
//       setMessage(`❌ 预测失败：${err.message}`);
//       setPredictionResult([]);
//       return null;
//     } finally {
//       setIsInferencing(false);
//     }
//   };

//   // -------------------------- 完成上传 --------------------------
//   const completeUpload = async () => {
//     try {
//       const response = await fetch(`${REMOTE_API_URL}/upload/complete`, {
//         method: 'POST',
//         headers: { 'Content-Type': 'application/json' },
//         body: JSON.stringify({ upload_id: uploadIdRef.current })
//       });

//       if (!response.ok) throw new Error('合并文件失败');
//       const data = await response.json();
//       setMessage(`✅ 上传成功！合并后的视频路径：${data.video_path}`);

//       await callSpringBootInference(data.video_path);
//       return true;
//     } catch (err) {
//       setMessage(`❌ 合并失败：${err.message}`);
//       return false;
//     }
//   };

//   // -------------------------- 一键上传并预测 --------------------------
//   const handleUpload = async () => {
//     if (!file) {
//       setMessage('❌ 请先选择视频文件！');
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
//       setMessage(`❌ 上传失败：${err.message}`);
//     } finally {
//       setIsProcessing(false);
//       setIsUploading(false);
//     }
//   };

//   const handleCancel = () => {
//     if (isUploading) {
//       abortControllerRef.current?.abort();
//       setMessage('⚠️ 正在取消上传...');
//     }
//   };

//   const toggleTaskDetail = (taskId) => {
//     setExpandedTaskId(expandedTaskId === taskId ? null : taskId);
//   };

//   // -------------------------- 视频播放-实时帧动作（修改部分） --------------------------
//   useEffect(() => {
//     if (videoRef.current && predictionResult.length > 0) {
//       const video = videoRef.current;
      
//       // 获取视频帧率（假设为30fps，实际应该从视频获取）
//       const fps = 30;
      
//       const handleTimeUpdate = () => {
//         // 计算当前帧索引（视频实际帧数）
//         const videoFrameIndex = Math.floor(video.currentTime * fps);
        
//         // 将视频帧索引映射到预测结果数组索引（1帧对应数组的2帧）
//         const predictionIndex = Math.floor(videoFrameIndex / 2);
        
//         if (predictionIndex >= 0 && predictionIndex < predictionResult.length) {
//           const label = predictionResult[predictionIndex];
//           const actionName = actionMapping[label] || `未知动作(${label})`;
//           setCurrentFramePrediction(`当前帧动作：${actionName}`);
//         }
//       };
      
//       video.addEventListener('timeupdate', handleTimeUpdate);
//       return () => video.removeEventListener('timeupdate', handleTimeUpdate);
//     }
//   }, [predictionResult, videoPreviewUrl]); // eslint-disable-line react-hooks/exhaustive-deps

//   // -------------------------- 时间轴渲染（修改部分） --------------------------
//   const renderTimeline = () => {
//     if (predictionResult.length === 0) return null;

//     const mergedActions = [];
//     let currentAction = predictionResult[0];
//     let count = 1;

//     for (let i = 1; i < predictionResult.length; i++) {
//       if (predictionResult[i] === currentAction) {
//         count++;
//       } else {
//         // 将数组中的1帧当作2帧处理
//         mergedActions.push({ code: currentAction, count: count * 2 });
//         currentAction = predictionResult[i];
//         count = 1;
//       }
//     }
//     mergedActions.push({ code: currentAction, count: count * 2 });

//     // 计算总帧数（数组长度 × 2）
//     const totalVideoFrames = predictionResult.length * 2;

//     const items = mergedActions.map((item, index) => {
//       const label = item.code;
//       const color = actionColors[label] || '#999';
//       const widthPercent = ((item.count / totalVideoFrames) * 100).toFixed(2);
//       const name = actionMapping[label] || `动作 ${label}`;

//       return (
//         <div
//           key={index}
//           title={`${name}（${item.count} 帧）`}
//           style={{
//             width: `${widthPercent}%`,
//             height: '18px',
//             backgroundColor: color,
//             borderRight: '1px solid rgba(255,255,255,0.4)'
//           }}
//         />
//       );
//     });

//     return (
//       <div style={timelineContainerStyle}>
//         <div style={timelineLabelStyle}>整段视频动作时间轴（总帧数：{totalVideoFrames}）</div>
//         <div style={timelineBarOuterStyle}>{items}</div>
//       </div>
//     );
//   };

//   // -------------------------- 统计数据（柱状图等，修改部分） --------------------------
//   const actionFrameCount = {};
//   predictionResult.forEach((label) => {
//     if (!actionFrameCount[label]) actionFrameCount[label] = 0;
//     // 将数组中的1帧当作2帧计数
//     actionFrameCount[label] += 2;
//   });

//   const detectedActionsSet = new Set(predictionResult);

//   // 动态图例：按动作首次出现顺序
//   const legendOrder = [];
//   const legendSet = new Set();
//   predictionResult.forEach((label) => {
//     if (!legendSet.has(label)) {
//       legendSet.add(label);
//       legendOrder.push(label);
//     }
//   });

//   // 计算总视频帧数（数组长度 × 2）
//   const totalVideoFrames = predictionResult.length * 2;

//   // -------------------------- JSX --------------------------
//   return (
//     <div style={containerStyle}>
//       <style>{buttonStyles}</style>

//       {/* 顶部标题 */}
//       <header style={headerStyle}>
//         <h1 style={titleStyle}>🎥 维保动作分割平台</h1>
//         <p style={subtitleStyle}>支持大视频分片上传、动作分割、统计与标准流程对比</p>
//       </header>

//       {/* 上半部分：左上传 + 右历史记录，高度一致 */}
//       <div style={topRowStyle}>
//         {/* 左：上传 & 视频预览 */}
//         <div style={leftCardStyle}>
//           <h2 style={cardTitleStyle}>上传视频并分割</h2>

//           {/* 文件选择 */}
//           <div style={fileSelectAreaStyle}>
//             <input
//               type="file"
//               accept="video/mp4"
//               onChange={handleFileSelect}
//               style={fileInputStyle}
//               id="video-upload"
//               disabled={isProcessing}
//             />
//             <label htmlFor="video-upload" style={fileLabelStyle}>
//               选择 MP4 视频
//             </label>
//           </div>

//           {/* 视频预览 */}
//           {videoPreviewUrl && (
//             <div style={videoPreviewContainerStyle}>
//               <div style={videoFixedWidthWrapperStyle}>
//                 <video
//                   ref={videoRef}
//                   src={videoPreviewUrl}
//                   controls
//                   autoPlay
//                   muted
//                   playsInline
//                   style={videoStyle}
//                 >
//                   您的浏览器不支持 HTML5 视频
//                 </video>
//               </div>
//               <p style={previewHintStyle}>
//                 提示：此处为本地预览，上传成功并完成预测后会根据服务器结果进行统计。
//                 {predictionResult.length > 0 && (
//                   <span> 预测帧数：{predictionResult.length}，视频总帧数：{totalVideoFrames}</span>
//                 )}
//               </p>

//               {currentFramePrediction && (
//                 <p style={framePredictionStyle}>{currentFramePrediction}</p>
//               )}
//             </div>
//           )}

//           {/* 消息提示 */}
//           <div style={messageStyle}>{message}</div>

//           {/* 上传进度 */}
//           {isUploading && (
//             <div style={progressContainerStyle}>
//               <div style={progressBarBgStyle}>
//                 <div style={{ ...progressBarFillStyle, width: `${uploadProgress}%` }} />
//               </div>
//               <div style={progressDetailStyle}>
//                 分片进度：{currentChunk}/{totalChunksRef.current}，已上传{' '}
//                 {formatFileSize(currentChunk * chunkSizeRef.current)}
//               </div>
//             </div>
//           )}

//           {/* 预测中 */}
//           {isInferencing && (
//             <div style={loadingStyle}>
//               <div style={spinnerStyle} />
//               <span style={loadingTextStyle}>正在进行动作预测，请稍候...</span>
//             </div>
//           )}

//           {/* 按钮 */}
//           <div style={buttonGroupStyle}>
//             <button
//               className="primary-btn"
//               onClick={handleUpload}
//               disabled={!file || isProcessing}
//             >
//               {isProcessing ? '处理中...' : '一键上传并预测'}
//             </button>
//             <button
//               className="cancel-btn"
//               onClick={handleCancel}
//               disabled={!isUploading}
//             >
//               取消上传
//             </button>
//           </div>
//         </div>

//         {/* 右：历史记录 */}
//         <div style={rightCardStyle}>
//           <div style={historyHeaderStyle}>
//             <h2 style={cardTitleStyle}>历史任务记录</h2>
//             <button
//               className="refresh-btn"
//               onClick={fetchHistoryTasks}
//               disabled={isLoadingHistory}
//             >
//               {isLoadingHistory ? '加载中...' : '刷新'}
//             </button>
//           </div>

//           {isLoadingHistory ? (
//             <div style={historyLoadingStyle}>
//               <div style={spinnerStyle} />
//               <span>正在加载历史记录...</span>
//             </div>
//           ) : historyTasks.length === 0 ? (
//             <div style={emptyHistoryStyle}>
//               <p>暂无历史任务记录</p>
//               <p style={emptyHintStyle}>上传视频并预测后，这里会显示历史任务。</p>
//             </div>
//           ) : (
//             <div style={historyListStyle}>
//               {historyTasks.map((task) => {
//                 let taskPredictions = [];
//                 try {
//                   taskPredictions =
//                     task.predictions && task.predictions.startsWith('[')
//                       ? JSON.parse(task.predictions)
//                       : task.predictions
//                       ? [task.predictions]
//                       : [];
//                 } catch (e) {
//                   taskPredictions = [task.predictions || '未知'];
//                 }

//                 return (
//                   <div
//                     key={task.id}
//                     style={historyItemStyle}
//                     onClick={() => toggleTaskDetail(task.id)}
//                   >
//                     <div style={historyItemHeaderStyle2}>
//                       <div style={historyItemTitleStyle}>
//                         <span
//                           style={
//                             task.status === 'SUCCESS'
//                               ? successTagStyle
//                               : errorTagStyle
//                           }
//                         >
//                           {task.status === 'SUCCESS' ? '成功' : '失败'}
//                         </span>
//                         <span style={filenameStyle}>{task.videoName}</span>
//                       </div>
//                       <div style={historyItemMetaStyle}>
//                         <span style={timeStyle}>
//                           {formatDateTime(task.createTime)}
//                         </span>
//                         <span style={expandIconStyle}>
//                           {expandedTaskId === task.id ? '▼' : '►'}
//                         </span>
//                       </div>
//                     </div>

//                     {expandedTaskId === task.id && (
//                       <div style={historyItemDetailStyle}>
//                         <div style={detailRowStyle}>
//                           <span style={detailLabelStyle}>视频路径：</span>
//                           <span style={detailValueStyle}>
//                             {task.videoPath || '无'}
//                           </span>
//                         </div>
//                         <div style={detailRowStyle}>
//                           <span style={detailLabelStyle}>特征文件路径：</span>
//                           <span style={detailValueStyle}>
//                             {task.npyPath || '无'}
//                           </span>
//                         </div>
//                         <div style={detailRowStyle}>
//                           <span style={detailLabelStyle}>预测动作序列：</span>
//                           <div style={predictionArrayStyle}>
//                             {taskPredictions.map((val, idx) => {
//                               const name = actionMapping[val] || `动作 ${val}`;
//                               return (
//                                 <span key={idx} style={predictionItemStyle}>
//                                   {name}
//                                 </span>
//                               );
//                             })}
//                           </div>
//                         </div>
//                       </div>
//                     )}
//                   </div>
//                 );
//               })}
//             </div>
//           )}
//         </div>
//       </div>

//       {/* 下半部分：左 = 动作帧统计(柱状图+图例+时间轴)，右 = 标准流程 */}
//       {predictionResult.length > 0 && (
//         <div style={statsSectionStyle}>
//           {/* 左：动作帧统计 */}
//           <div style={statsLeftCardStyle}>
//             <h3 style={statsCardTitleStyle}>动作帧统计（总视频帧数：{totalVideoFrames}）</h3>

//             <div style={statsTopInnerRowStyle}>
//               {/* 柱状图 */}
//               <div style={barChartContainerStyle}>
//                 {Object.keys(actionFrameCount).length === 0 ? (
//                   <div style={{ color: '#718096', fontSize: 13 }}>暂无统计数据</div>
//                 ) : (
//                   Object.entries(actionFrameCount).map(([label, count]) => {
//                     const numericLabel = Number(label);
//                     const percent = ((count / totalVideoFrames) * 100).toFixed(1);
//                     const color = actionColors[numericLabel] || '#999';

//                     return (
//                       <div key={label} style={barRowStyle}>
//                         <div style={barLabelStyle}>
//                           {actionMapping[numericLabel] || `动作 ${label}`}
//                         </div>
//                         <div style={barOuterStyle}>
//                           <div
//                             style={{
//                               ...barInnerStyle,
//                               width: `${percent}%`,
//                               backgroundColor: color
//                             }}
//                           />
//                         </div>
//                         <div style={barValueStyle}>
//                           {count} 帧（{percent}%）
//                         </div>
//                       </div>
//                     );
//                   })
//                 )}
//               </div>

//               {/* 动态图例（按出现顺序） */}
//               <div style={legendContainerStyle}>
//                 <div style={legendTitleStyle}>图例（按出现顺序）</div>
//                 <div style={legendListStyle}>
//                   {legendOrder.map((label) => {
//                     const name = actionMapping[label] || `动作 ${label}`;
//                     const color = actionColors[label] || '#999';
//                     return (
//                       <div key={label} style={legendItemStyle}>
//                         <span
//                           style={{
//                             ...legendColorBoxStyle,
//                             backgroundColor: color
//                           }}
//                         />
//                         <span style={legendTextStyle}>{name}</span>
//                       </div>
//                     );
//                   })}
//                 </div>
//               </div>
//             </div>

//             {/* 时间轴 */}
//             <div style={timelineWrapperStyle}>{renderTimeline()}</div>
//           </div>

//           {/* 右：标准流程 */}
//           <div style={standardFlowCardStyle}>
//             <h3 style={statsCardTitleStyle}>标准流程</h3>
//             <p style={standardFlowDescStyle}>
//               以下为标准操作流程：检测结果中包含的步骤会高亮显示，并在前面打勾。
//             </p>
//             <div style={standardFlowListStyle}>
//               {standardFlowOrder.map((label) => {
//                 const name = actionMapping[label] || `动作 ${label}`;
//                 const color = actionColors[label] || '#999';
//                 const isHit = detectedActionsSet.has(label);

//                 return (
//                   <div
//                     key={label}
//                     style={{
//                       ...standardFlowItemStyle,
//                       backgroundColor: isHit ? '#ebf8ff' : '#f7fafc',
//                       borderColor: isHit ? '#63b3ed' : '#e2e8f0'
//                     }}
//                   >
//                     <span style={standardFlowCheckStyle}>
//                       {isHit ? '✔' : ''}
//                     </span>
//                     <span
//                       style={{
//                         ...standardFlowColorBoxStyle,
//                         backgroundColor: color
//                       }}
//                     />
//                     <span style={standardFlowTextStyle}>{name}</span>
//                   </div>
//                 );
//               })}
//             </div>
//           </div>
//         </div>
//       )}

//       {/* 页脚 */}
//       <footer style={footerStyle}>
//         © 2025 视频动作预测平台 | 分片上传 · 动作识别 · 标准流程对比
//       </footer>
//     </div>
//   );
// };

// // -------------------------- 样式 --------------------------
// const containerStyle = {
//   maxWidth: '1200px',
//   margin: '0 auto',
//   padding: '24px 16px 40px',
//   fontFamily: '"Microsoft YaHei", system-ui, -apple-system, BlinkMacSystemFont, sans-serif',
//   color: '#2d3748'
// };

// const headerStyle = {
//   textAlign: 'center',
//   marginBottom: '24px'
// };

// const titleStyle = {
//   fontSize: '26px',
//   margin: '0 0 6px 0',
//   fontWeight: 600
// };

// const subtitleStyle = {
//   fontSize: '14px',
//   margin: 0,
//   color: '#718096'
// };

// const topRowStyle = {
//   display: 'flex',
//   gap: '20px',
//   alignItems: 'stretch',
//   marginBottom: '20px'
// };

// const leftCardStyle = {
//   flex: 1,
//   backgroundColor: '#ffffff',
//   borderRadius: '12px',
//   padding: '16px 20px 20px',
//   boxShadow: '0 2px 8px rgba(0,0,0,0.04)',
//   display: 'flex',
//   flexDirection: 'column'
// };

// const rightCardStyle = {
//   flex: 1,
//   backgroundColor: '#ffffff',
//   borderRadius: '12px',
//   padding: '16px 20px 20px',
//   boxShadow: '0 2px 8px rgba(0,0,0,0.04)',
//   display: 'flex',
//   flexDirection: 'column'
// };

// const cardTitleStyle = {
//   margin: '0 0 12px 0',
//   fontSize: '16px',
//   fontWeight: 600
// };

// const fileSelectAreaStyle = { marginBottom: '12px' };
// const fileInputStyle = { display: 'none' };

// const fileLabelStyle = {
//   display: 'inline-block',
//   padding: '8px 16px',
//   backgroundColor: '#3182ce',
//   color: '#fff',
//   borderRadius: '6px',
//   fontSize: '14px',
//   cursor: 'pointer'
// };

// const videoPreviewContainerStyle = {
//   marginTop: '10px',
//   marginBottom: '10px'
// };

// // 固定视频最大宽度，居中显示
// const videoFixedWidthWrapperStyle = {
//   width: '100%',
//   maxWidth: '720px',
//   margin: '0 auto',
//   borderRadius: '8px',
//   overflow: 'hidden',
//   backgroundColor: '#000'
// };

// const videoStyle = {
//   width: '100%',
//   display: 'block'
// };

// const previewHintStyle = {
//   marginTop: '8px',
//   fontSize: '12px',
//   color: '#718096'
// };

// const framePredictionStyle = {
//   marginTop: '6px',
//   fontSize: '13px',
//   color: '#2b6cb0',
//   padding: '6px 8px',
//   backgroundColor: '#ebf8ff',
//   borderRadius: '6px'
// };

// const messageStyle = {
//   marginTop: '8px',
//   fontSize: '13px',
//   color: '#4a5568',
//   backgroundColor: '#f7fafc',
//   borderRadius: '6px',
//   padding: '8px 10px',
//   minHeight: '32px'
// };

// const progressContainerStyle = {
//   marginTop: '10px'
// };

// const progressBarBgStyle = {
//   height: '8px',
//   backgroundColor: '#edf2f7',
//   borderRadius: '999px',
//   overflow: 'hidden'
// };

// const progressBarFillStyle = {
//   height: '100%',
//   backgroundColor: '#48bb78',
//   borderRadius: '999px',
//   transition: 'width 0.2s'
// };

// const progressDetailStyle = {
//   marginTop: '4px',
//   fontSize: '12px',
//   color: '#718096'
// };

// const loadingStyle = {
//   marginTop: '10px',
//   display: 'flex',
//   alignItems: 'center',
//   padding: '8px 10px',
//   backgroundColor: '#ebf8ff',
//   borderRadius: '6px'
// };

// const spinnerStyle = {
//   width: '16px',
//   height: '16px',
//   borderRadius: '50%',
//   border: '2px solid rgba(49,130,206,0.3)',
//   borderTopColor: '#3182ce',
//   animation: 'spin 1s linear infinite'
// };

// const loadingTextStyle = {
//   marginLeft: '8px',
//   fontSize: '13px',
//   color: '#2b6cb0'
// };

// const buttonGroupStyle = {
//   display: 'flex',
//   gap: '10px',
//   marginTop: '12px'
// };

// // 历史记录
// const historyHeaderStyle = {
//   display: 'flex',
//   justifyContent: 'space-between',
//   alignItems: 'center',
//   marginBottom: '10px'
// };

// const historyLoadingStyle = {
//   flex: 1,
//   display: 'flex',
//   alignItems: 'center',
//   justifyContent: 'center',
//   color: '#718096',
//   fontSize: '14px'
// };

// const emptyHistoryStyle = {
//   flex: 1,
//   display: 'flex',
//   flexDirection: 'column',
//   alignItems: 'center',
//   justifyContent: 'center',
//   color: '#718096',
//   fontSize: '14px'
// };

// const emptyHintStyle = {
//   marginTop: '4px',
//   fontSize: '12px',
//   color: '#a0aec0'
// };

// const historyListStyle = {
//   flex: 1,
//   overflowY: 'auto',
//   paddingRight: '4px',
//   maxHeight: '460px'
// };

// const historyItemStyle = {
//   backgroundColor: '#f7fafc',
//   borderRadius: '8px',
//   padding: '10px 10px',
//   marginBottom: '8px',
//   cursor: 'pointer'
// };

// const historyItemHeaderStyle2 = {
//   display: 'flex',
//   justifyContent: 'space-between',
//   alignItems: 'center'
// };

// const historyItemTitleStyle = {
//   display: 'flex',
//   alignItems: 'center',
//   gap: '6px'
// };

// const successTagStyle = {
//   padding: '2px 8px',
//   borderRadius: '999px',
//   fontSize: '12px',
//   backgroundColor: 'rgba(72,187,120,0.15)',
//   color: '#2f855a'
// };

// const errorTagStyle = {
//   padding: '2px 8px',
//   borderRadius: '999px',
//   fontSize: '12px',
//   backgroundColor: 'rgba(229,62,62,0.08)',
//   color: '#c53030'
// };

// const filenameStyle = {
//   fontSize: '14px',
//   color: '#2d3748'
// };

// const historyItemMetaStyle = {
//   display: 'flex',
//   alignItems: 'center',
//   gap: '6px'
// };

// const timeStyle = {
//   fontSize: '12px',
//   color: '#a0aec0'
// };

// const expandIconStyle = {
//   fontSize: '12px',
//   color: '#3182ce'
// };

// const historyItemDetailStyle = {
//   marginTop: '8px',
//   borderTop: '1px solid #e2e8f0',
//   paddingTop: '8px',
//   fontSize: '13px'
// };

// const detailRowStyle = {
//   marginBottom: '6px'
// };

// const detailLabelStyle = {
//   color: '#718096',
//   marginRight: '4px'
// };

// const detailValueStyle = {
//   color: '#2d3748',
//   wordBreak: 'break-all'
// };

// const predictionArrayStyle = {
//   display: 'flex',
//   flexWrap: 'wrap',
//   gap: '6px',
//   marginTop: '4px'
// };

// const predictionItemStyle = {
//   padding: '2px 6px',
//   borderRadius: '4px',
//   backgroundColor: '#edf2f7',
//   fontSize: '12px',
//   color: '#2d3748'
// };
// // 下半部分整体容器：左统计 + 右标准流程
// const statsSectionStyle = {
//   marginTop: '10px',
//   display: 'flex',
//   gap: '16px',
//   alignItems: 'stretch'
// };

// // 左：动作帧统计卡片
// const statsLeftCardStyle = {
//   flex: 2,
//   backgroundColor: '#ffffff',
//   borderRadius: '12px',
//   padding: '14px 20px 16px',
//   boxShadow: '0 2px 8px rgba(0,0,0,0.04)',
//   border: '1px solid #edf2f7',
//   display: 'flex',
//   flexDirection: 'column'
// };

// const statsCardTitleStyle = {
//   margin: '0 0 8px 0',
//   fontSize: '15px',
//   fontWeight: 600,
//   color: '#2d3748'
// };

// const statsTopInnerRowStyle = {
//   display: 'flex',
//   gap: '12px',
//   alignItems: 'flex-start'
// };

// // 柱状图
// const barChartContainerStyle = {
//   flex: 2,
//   maxHeight: '220px',
//   overflowY: 'auto',
//   paddingRight: '4px'
// };

// const barRowStyle = {
//   display: 'flex',
//   alignItems: 'center',
//   marginBottom: '6px'
// };

// const barLabelStyle = {
//   width: '180px',
//   fontSize: '13px',
//   color: '#4a5568',
//   paddingRight: '6px'
// };

// const barOuterStyle = {
//   flex: 1,
//   height: '10px',
//   borderRadius: '999px',
//   backgroundColor: '#edf2f7',
//   overflow: 'hidden',
//   marginRight: '6px'
// };

// const barInnerStyle = {
//   height: '100%',
//   borderRadius: '999px'
// };

// const barValueStyle = {
//   minWidth: '110px',
//   fontSize: '12px',
//   color: '#718096',
//   textAlign: 'right'
// };

// // 动态图例
// const legendContainerStyle = {
//   flex: 1,
//   maxHeight: '220px',
//   overflowY: 'auto',
//   padding: '6px 8px',
//   backgroundColor: '#f7fafc',
//   borderRadius: '8px',
//   border: '1px solid #e2e8f0'
// };

// const legendTitleStyle = {
//   fontSize: '13px',
//   fontWeight: 600,
//   color: '#2d3748',
//   marginBottom: '4px'
// };

// const legendListStyle = {
//   display: 'flex',
//   flexDirection: 'column',
//   gap: '4px'
// };

// const legendItemStyle = {
//   display: 'flex',
//   alignItems: 'center',
//   fontSize: '12px',
//   color: '#4a5568'
// };

// const legendColorBoxStyle = {
//   width: '14px',
//   height: '14px',
//   borderRadius: '4px',
//   marginRight: '6px',
//   border: '1px solid rgba(0,0,0,0.1)'
// };

// const legendTextStyle = {
//   flex: 1,
//   whiteSpace: 'nowrap',
//   overflow: 'hidden',
//   textOverflow: 'ellipsis'
// };

// // 标准流程卡片（右）
// const standardFlowCardStyle = {
//   flex: 1,
//   backgroundColor: '#ffffff',
//   borderRadius: '12px',
//   padding: '14px 16px 16px',
//   boxShadow: '0 2px 8px rgba(0,0,0,0.04)',
//   border: '1px solid #edf2f7',
//   display: 'flex',
//   flexDirection: 'column'
// };

// const standardFlowDescStyle = {
//   fontSize: '12px',
//   color: '#718096',
//   marginTop: '4px',
//   marginBottom: '8px'
// };

// const standardFlowListStyle = {
//   display: 'flex',
//   flexDirection: 'column',
//   gap: '6px',
//   maxHeight: '260px',
//   overflowY: 'auto',
//   paddingRight: '4px'
// };

// const standardFlowItemStyle = {
//   display: 'flex',
//   alignItems: 'center',
//   padding: '4px 6px',
//   borderRadius: '6px',
//   border: '1px solid #e2e8f0',
//   fontSize: '12px'
// };

// const standardFlowCheckStyle = {
//   width: '18px',
//   textAlign: 'center',
//   marginRight: '4px',
//   color: '#38a169'
// };

// const standardFlowColorBoxStyle = {
//   width: '14px',
//   height: '14px',
//   borderRadius: '4px',
//   marginRight: '6px',
//   border: '1px solid rgba(0,0,0,0.1)'
// };

// const standardFlowTextStyle = {
//   flex: 1,
//   whiteSpace: 'nowrap',
//   overflow: 'hidden',
//   textOverflow: 'ellipsis'
// };

// // 时间轴
// const timelineWrapperStyle = {
//   marginTop: '10px'
// };

// const timelineContainerStyle = {
//   marginTop: '4px'
// };

// const timelineLabelStyle = {
//   fontSize: '12px',
//   color: '#718096',
//   marginBottom: '4px'
// };

// const timelineBarOuterStyle = {
//   width: '100%',
//   borderRadius: '6px',
//   overflow: 'hidden',
//   display: 'flex',
//   backgroundColor: '#e2e8f0'
// };

// // 页脚
// const footerStyle = {
//   marginTop: '18px',
//   textAlign: 'center',
//   fontSize: '12px',
//   color: '#a0aec0'
// };

// export default VideoUpload;
import React, { useState, useRef, useEffect } from 'react';

const VideoUpload = () => {
  // 核心状态管理
  const [file, setFile] = useState(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [message, setMessage] = useState('');
  const [uploadProgress, setUploadProgress] = useState(0);
  const [currentChunk, setCurrentChunk] = useState(0);
  const [isInferencing, setIsInferencing] = useState(false);

  // 视频预览与预测结果
  const [videoPreviewUrl, setVideoPreviewUrl] = useState('');
  const [predictionResult, setPredictionResult] = useState([]);
  const videoRef = useRef(null);
  const [currentFramePrediction, setCurrentFramePrediction] = useState('');

  // 历史记录
  const [historyTasks, setHistoryTasks] = useState([]);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);
  const [expandedTaskId, setExpandedTaskId] = useState(null);
  const [selectedHistoryTask, setSelectedHistoryTask] = useState(null);

  // 上传相关
  const totalChunksRef = useRef(0);
  const uploadIdRef = useRef('');
  const chunkSizeRef = useRef(5 * 1024 * 1024); // 5MB
  const abortControllerRef = useRef(null);

  // 服务地址
  const REMOTE_API_URL = 'http://120.55.94.127:8001';
  const SPRING_BOOT_URL = 'http://localhost:8080/api/v1/video-tasks/upload-video';
  const SPRING_BOOT_HISTORY_URL = 'http://localhost:8080/api/v1/video-tasks/history';

  // 动作名称映射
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
    11: '切换到紧急制动',
    12: '断电',
    13: '确认铁芯动作灵活',
    14: '紧固铁芯',
    15: '松开锁紧螺栓',
    16: '锁紧螺栓',
    17: '拆下制动器',
    18: '安装制动器',
    19: '更换抱闸'
  };

  // 颜色映射
  const actionColors = {
    0: '#f5f5f5',
    1: '#1f77b4',
    2: '#ff7f0e',
    3: '#2ca02c',
    4: '#d62728',
    5: '#9467bd',
    6: '#8c564b',
    7: '#e377c2',
    8: '#17becf',
    9: '#bcbd22',
    10: '#ff9896',
    11: '#c5b0d5',
    12: '#98df8a',
    13: '#aec7e8',
    14: '#f7b6d2',
    15: '#dbdb8d',
    16: '#9edae5',
    17: '#c49c94',
    18: '#fdd0a2',
    19: '#2c3e50'
  };

  // 标准流程顺序
  const standardFlowOrder = [
    12, 11, 1, 2, 17, 3, 4, 5, 18, 13, 7, 8
  ];

  // 获取当前显示的预测结果
  const getCurrentPredictions = () => {
    if (selectedHistoryTask && selectedHistoryTask.predictions) {
      return selectedHistoryTask.predictions;
    }
    return predictionResult;
  };

  // 检查是否有数据显示
  const hasDataToShow = getCurrentPredictions().length > 0;

  // -------------------------- 历史记录加载 --------------------------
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
        throw new Error(`HTTP ${response.status}`);
      }
      const data = await response.json();
      setHistoryTasks(data);
      setMessage(`成功加载 ${data.length} 条历史记录`);
    } catch (err) {
      setMessage(`历史记录加载失败：${err.message}`);
      console.error('历史记录加载错误:', err);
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

  // -------------------------- 文件选择 --------------------------
  const handleFileSelect = (e) => {
    const selected = e.target.files[0];
    if (selected) {
      if (selected.type === 'video/mp4') {
        setFile(selected);
        const previewUrl = URL.createObjectURL(selected);
        setVideoPreviewUrl(previewUrl);
        setMessage(`✅ 已选择文件：${selected.name}`);

        // 重置状态
        setPredictionResult([]);
        setCurrentFramePrediction('');
        setUploadProgress(0);
        setCurrentChunk(0);
        totalChunksRef.current = 0;
        uploadIdRef.current = '';
        
        // 清除选中的历史记录
        setSelectedHistoryTask(null);
      } else {
        setMessage('❌ 请选择 MP4 格式的视频文件！');
        setFile(null);
        setVideoPreviewUrl('');
      }
    }
  };

  const formatFileSize = (bytes) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    return `${(bytes / (1024 * 1024 * 1024)).toFixed(1)} GB`;
  };

  const formatDateTime = (dateStr) => {
    if (!dateStr) return '无';
    const date = new Date(dateStr);
    return date.toLocaleString('zh-CN');
  };

  // -------------------------- 同名视频校验 --------------------------
  const checkDuplicateVideo = async () => {
    try {
      setMessage(`🔍 正在校验是否存在同名视频...`);
      const response = await fetch(
        `${REMOTE_API_URL}/check/video-exists?filename=${encodeURIComponent(file.name)}`
      );
      if (!response.ok) throw new Error('校验同名视频失败');

      const checkResult = await response.json();

      if (checkResult.exists) {
        setMessage('✅ 已存在同名视频，直接进行预测...');
        await callSpringBootInference(checkResult.video_path);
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

  // -------------------------- 分片上传 --------------------------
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
      setMessage(`✅ 初始化成功！共 ${totalChunksRef.current} 个分片`);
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

      if (!response.ok) throw new Error(`分片 ${chunkIndex} 上传失败`);

      const progress = Math.round(((chunkIndex + 1) / totalChunksRef.current) * 100);
      setUploadProgress(progress);
      setCurrentChunk(chunkIndex + 1);
      setMessage(`✅ 分片 ${chunkIndex + 1}/${totalChunksRef.current} 上传成功`);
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

  // -------------------------- SpringBoot 预测 --------------------------
  const callSpringBootInference = async (videoPath) => {
    try {
      setIsInferencing(true);
      setMessage('🔄 正在进行视频分割和动作预测...');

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
      if (result.predictions) {
        const predictionsArray = JSON.parse(result.predictions);
        setPredictionResult(predictionsArray);
        setMessage('🎉 预测完成！已获取动作序列');
      } else {
        throw new Error('预测结果格式异常，未找到 predictions 字段');
      }

      fetchHistoryTasks();
      return result;
    } catch (err) {
      setMessage(`❌ 预测失败：${err.message}`);
      setPredictionResult([]);
      return null;
    } finally {
      setIsInferencing(false);
    }
  };

  // -------------------------- 完成上传 --------------------------
  const completeUpload = async () => {
    try {
      const response = await fetch(`${REMOTE_API_URL}/upload/complete`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ upload_id: uploadIdRef.current })
      });

      if (!response.ok) throw new Error('合并文件失败');
      const data = await response.json();
      setMessage(`✅ 上传成功！`);

      await callSpringBootInference(data.video_path);
      return true;
    } catch (err) {
      setMessage(`❌ 合并失败：${err.message}`);
      return false;
    }
  };

  // -------------------------- 一键上传并预测 --------------------------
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

  const handleCancel = () => {
    if (isUploading) {
      abortControllerRef.current?.abort();
      setMessage('⚠️ 正在取消上传...');
    }
  };

  const toggleTaskDetail = (taskId) => {
    setExpandedTaskId(expandedTaskId === taskId ? null : taskId);
  };

  // -------------------------- 选择历史记录 --------------------------
  const handleSelectHistoryTask = (task) => {
    try {
      console.log('选择历史记录:', task);
      
      let taskPredictions = [];
      
      // 解析预测结果
      if (task.predictions) {
        if (typeof task.predictions === 'string' && task.predictions.startsWith('[')) {
          taskPredictions = JSON.parse(task.predictions);
        } else if (Array.isArray(task.predictions)) {
          taskPredictions = task.predictions;
        } else {
          taskPredictions = [task.predictions];
        }
      }
      
      console.log('解析后的预测结果:', taskPredictions);
      
      setSelectedHistoryTask({
        id: task.id,
        videoName: task.videoName,
        createTime: task.createTime,
        predictions: taskPredictions
      });
      
      setMessage(`✅ 已选中历史记录：${task.videoName}`);
      
      // 清除当前上传的内容
      setFile(null);
      setVideoPreviewUrl('');
      setPredictionResult([]);
      
    } catch (err) {
      console.error('选择历史记录错误:', err);
      setMessage(`❌ 选择历史记录失败：${err.message}`);
    }
  };

  // -------------------------- 清除历史记录选择 --------------------------
  const handleClearHistorySelection = () => {
    setSelectedHistoryTask(null);
    setMessage('已清除历史记录选择');
  };

  // -------------------------- 视频播放-实时帧动作 --------------------------
  useEffect(() => {
    if (videoRef.current && getCurrentPredictions().length > 0) {
      const video = videoRef.current;
      const fps = 30;
      
      const handleTimeUpdate = () => {
        const videoFrameIndex = Math.floor(video.currentTime * fps);
        const predictionIndex = Math.floor(videoFrameIndex / 2);
        
        if (predictionIndex >= 0 && predictionIndex < getCurrentPredictions().length) {
          const label = getCurrentPredictions()[predictionIndex];
          const actionName = actionMapping[label] || `未知动作(${label})`;
          setCurrentFramePrediction(`当前帧动作：${actionName}`);
        }
      };
      
      video.addEventListener('timeupdate', handleTimeUpdate);
      return () => video.removeEventListener('timeupdate', handleTimeUpdate);
    }
  }, [getCurrentPredictions, videoPreviewUrl]);

  // -------------------------- 时间轴渲染 --------------------------
  const renderTimeline = () => {
    const currentPredictions = getCurrentPredictions();
    if (currentPredictions.length === 0) return null;

    const mergedActions = [];
    let currentAction = currentPredictions[0];
    let count = 1;

    for (let i = 1; i < currentPredictions.length; i++) {
      if (currentPredictions[i] === currentAction) {
        count++;
      } else {
        mergedActions.push({ code: currentAction, count: count * 2 });
        currentAction = currentPredictions[i];
        count = 1;
      }
    }
    mergedActions.push({ code: currentAction, count: count * 2 });

    const totalVideoFrames = currentPredictions.length * 2;

    const items = mergedActions.map((item, index) => {
      const label = item.code;
      const color = actionColors[label] || '#999';
      const widthPercent = ((item.count / totalVideoFrames) * 100).toFixed(2);
      const name = actionMapping[label] || `动作 ${label}`;

      return (
        <div
          key={index}
          title={`${name}（${item.count} 帧）`}
          style={{
            width: `${widthPercent}%`,
            height: '18px',
            backgroundColor: color,
            borderRight: '1px solid rgba(255,255,255,0.4)'
          }}
        />
      );
    });

    return (
      <div style={timelineContainerStyle}>
        <div style={timelineLabelStyle}>动作时间轴（总帧数：{totalVideoFrames}）</div>
        <div style={timelineBarOuterStyle}>{items}</div>
      </div>
    );
  };

  // -------------------------- 统计数据计算 --------------------------
  const currentPredictions = getCurrentPredictions();
  const totalVideoFrames = currentPredictions.length * 2;
  
  // 计算动作帧数统计
  const actionFrameCount = {};
  currentPredictions.forEach((label) => {
    if (!actionFrameCount[label]) actionFrameCount[label] = 0;
    actionFrameCount[label] += 2;
  });

  // 检测到的动作集合（用于标准流程高亮）
  const detectedActionsSet = new Set(currentPredictions);

  // 动态图例顺序
  const legendOrder = [];
  const legendSet = new Set();
  currentPredictions.forEach((label) => {
    if (!legendSet.has(label)) {
      legendSet.add(label);
      legendOrder.push(label);
    }
  });

  return (
    <div style={containerStyle}>
      <style>{`
        .primary-btn {
          padding: 10px 20px;
          background-color: #3182ce;
          color: white;
          border: none;
          border-radius: 6px;
          cursor: pointer;
          font-size: 14px;
        }
        .primary-btn:disabled {
          background-color: #a0aec0;
          cursor: not-allowed;
        }
        .cancel-btn {
          padding: 10px 20px;
          background-color: #edf2f7;
          color: #4a5568;
          border: none;
          border-radius: 6px;
          cursor: pointer;
          font-size: 14px;
        }
        .cancel-btn:disabled {
          background-color: #f7fafc;
          color: #a0aec0;
          cursor: not-allowed;
        }
        .refresh-btn {
          padding: 6px 14px;
          background-color: #edf2f7;
          color: #3182ce;
          border: none;
          border-radius: 6px;
          cursor: pointer;
          font-size: 13px;
        }
        .refresh-btn:disabled {
          color: #a0aec0;
          cursor: not-allowed;
        }
        .select-history-btn {
          padding: 4px 8px;
          background-color: #e6fffa;
          color: #234e52;
          border: 1px solid #81e6d9;
          border-radius: 4px;
          cursor: pointer;
          font-size: 12px;
          margin-top: 6px;
        }
        .clear-history-btn {
          padding: 4px 8px;
          background-color: #fff;
          color: #3182ce;
          border: 1px solid #3182ce;
          border-radius: 4px;
          cursor: pointer;
          font-size: 12px;
          margin-left: 10px;
        }
        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
      `}</style>

      {/* 顶部标题 */}
      <header style={headerStyle}>
        <h1 style={titleStyle}>🎥 维保动作分割平台</h1>
        <p style={subtitleStyle}>支持大视频分片上传、动作分割、统计与标准流程对比</p>
        
        {selectedHistoryTask && (
          <div style={selectedHistoryBannerStyle}>
            <span>当前查看历史记录：{selectedHistoryTask.videoName}</span>
            <button 
              className="clear-history-btn"
              onClick={handleClearHistorySelection}
            >
              清除选择
            </button>
          </div>
        )}
      </header>

      {/* 上半部分：左上传 + 右历史记录 */}
      <div style={topRowStyle}>
        {/* 左：上传 & 视频预览 */}
        <div style={leftCardStyle}>
          <h2 style={cardTitleStyle}>
            {selectedHistoryTask ? '查看历史记录' : '上传视频并分割'}
          </h2>

          {!selectedHistoryTask && (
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
          )}

          {videoPreviewUrl && (
            <div style={videoPreviewContainerStyle}>
              <div style={videoFixedWidthWrapperStyle}>
                <video
                  ref={videoRef}
                  src={videoPreviewUrl}
                  controls
                  autoPlay
                  muted
                  playsInline
                  style={videoStyle}
                >
                  您的浏览器不支持 HTML5 视频
                </video>
              </div>
              <p style={previewHintStyle}>
                {selectedHistoryTask 
                  ? '当前显示历史记录的预测结果' 
                  : '此处为本地预览，上传成功并完成预测后会根据服务器结果进行统计'}
              </p>

              {currentFramePrediction && (
                <p style={framePredictionStyle}>{currentFramePrediction}</p>
              )}
            </div>
          )}

          <div style={messageStyle}>{message}</div>

          {isUploading && (
            <div style={progressContainerStyle}>
              <div style={progressBarBgStyle}>
                <div style={{ ...progressBarFillStyle, width: `${uploadProgress}%` }} />
              </div>
              <div style={progressDetailStyle}>
                分片进度：{currentChunk}/{totalChunksRef.current}
              </div>
            </div>
          )}

          {isInferencing && (
            <div style={loadingStyle}>
              <div style={spinnerStyle} />
              <span style={loadingTextStyle}>正在进行动作预测，请稍候...</span>
            </div>
          )}

          {!selectedHistoryTask && (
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
          )}
        </div>

        {/* 右：历史记录 */}
        <div style={rightCardStyle}>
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
            <div style={historyLoadingStyle}>
              <div style={spinnerStyle} />
              <span>正在加载历史记录...</span>
            </div>
          ) : historyTasks.length === 0 ? (
            <div style={emptyHistoryStyle}>
              <p>暂无历史任务记录</p>
              <p style={emptyHintStyle}>上传视频并预测后，这里会显示历史任务。</p>
            </div>
          ) : (
            <div style={historyListStyle}>
              {historyTasks.map((task) => {
                let taskPredictions = [];
                try {
                  if (task.predictions) {
                    if (typeof task.predictions === 'string' && task.predictions.startsWith('[')) {
                      taskPredictions = JSON.parse(task.predictions);
                    } else if (Array.isArray(task.predictions)) {
                      taskPredictions = task.predictions;
                    } else {
                      taskPredictions = [task.predictions];
                    }
                  }
                } catch (e) {
                  taskPredictions = [];
                  console.error('解析预测结果错误:', e);
                }

                const isSelected = selectedHistoryTask && selectedHistoryTask.id === task.id;

                return (
                  <div
                    key={task.id}
                    style={{
                      ...historyItemStyle,
                      border: isSelected ? '2px solid #3182ce' : '1px solid #e2e8f0',
                      backgroundColor: isSelected ? '#ebf8ff' : '#ffffff'
                    }}
                  >
                    <div style={historyItemHeaderStyle}>
                      <div style={historyItemTitleStyle}>
                        <span style={task.status === 'SUCCESS' ? successTagStyle : errorTagStyle}>
                          {task.status === 'SUCCESS' ? '成功' : '失败'}
                        </span>
                        <span style={filenameStyle}>{task.videoName}</span>
                        {isSelected && <span style={selectedBadgeStyle}>已选中</span>}
                      </div>
                      <div style={historyItemMetaStyle}>
                        <span style={timeStyle}>{formatDateTime(task.createTime)}</span>
                        <span 
                          style={expandIconStyle}
                          onClick={() => toggleTaskDetail(task.id)}
                        >
                          {expandedTaskId === task.id ? '▼' : '►'}
                        </span>
                      </div>
                    </div>

                    {expandedTaskId === task.id && (
                      <div style={historyItemDetailStyle}>
                        <div style={detailRowStyle}>
                          <span style={detailLabelStyle}>视频路径：</span>
                          <span style={detailValueStyle}>{task.videoPath || '无'}</span>
                        </div>
                        <div style={detailRowStyle}>
                          <span style={detailLabelStyle}>预测动作序列：</span>
                          <div style={predictionArrayStyle}>
                            {taskPredictions.slice(0, 10).map((val, idx) => {
                              const name = actionMapping[val] || `动作 ${val}`;
                              return (
                                <span key={idx} style={predictionItemStyle}>
                                  {name}
                                </span>
                              );
                            })}
                            {taskPredictions.length > 10 && (
                              <span style={predictionItemStyle}>...等{taskPredictions.length}个动作</span>
                            )}
                          </div>
                        </div>
                        <button
                          className="select-history-btn"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleSelectHistoryTask(task);
                          }}
                        >
                          {isSelected ? '已选中' : '选择此项查看统计'}
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* 下半部分：只在有数据时显示 */}
      {hasDataToShow && (
        <div style={statsSectionStyle}>
          {/* 左：动作帧统计 */}
          <div style={statsLeftCardStyle}>
            <h3 style={statsCardTitleStyle}>
              动作帧统计
              {selectedHistoryTask && <span style={historySourceBadgeStyle}>来自历史记录</span>}
            </h3>

            <div style={statsTopInnerRowStyle}>
              {/* 柱状图 */}
              <div style={barChartContainerStyle}>
                {Object.keys(actionFrameCount).length === 0 ? (
                  <div style={{ color: '#718096', fontSize: 13 }}>暂无统计数据</div>
                ) : (
                  Object.entries(actionFrameCount)
                    .sort((a, b) => b[1] - a[1])
                    .map(([label, count]) => {
                      const numericLabel = Number(label);
                      const percent = ((count / totalVideoFrames) * 100).toFixed(1);
                      const color = actionColors[numericLabel] || '#999';

                      return (
                        <div key={label} style={barRowStyle}>
                          <div style={barLabelStyle}>
                            {actionMapping[numericLabel] || `动作 ${label}`}
                          </div>
                          <div style={barOuterStyle}>
                            <div
                              style={{
                                ...barInnerStyle,
                                width: `${percent}%`,
                                backgroundColor: color
                              }}
                            />
                          </div>
                          <div style={barValueStyle}>
                            {count} 帧（{percent}%）
                          </div>
                        </div>
                      );
                    })
                )}
              </div>

              {/* 动态图例 */}
              <div style={legendContainerStyle}>
                <div style={legendTitleStyle}>图例（按出现顺序）</div>
                <div style={legendListStyle}>
                  {legendOrder.map((label) => {
                    const name = actionMapping[label] || `动作 ${label}`;
                    const color = actionColors[label] || '#999';
                    return (
                      <div key={label} style={legendItemStyle}>
                        <span
                          style={{
                            ...legendColorBoxStyle,
                            backgroundColor: color
                          }}
                        />
                        <span style={legendTextStyle}>{name}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* 时间轴 */}
            <div style={timelineWrapperStyle}>
              {renderTimeline()}
            </div>
          </div>

          {/* 右：标准流程 */}
          <div style={standardFlowCardStyle}>
            <h3 style={statsCardTitleStyle}>标准流程对比</h3>
            <p style={standardFlowDescStyle}>
              检测结果中包含的步骤会高亮显示
            </p>
            <div style={standardFlowListStyle}>
              {standardFlowOrder.map((label) => {
                const name = actionMapping[label] || `动作 ${label}`;
                const color = actionColors[label] || '#999';
                const isHit = detectedActionsSet.has(label);

                return (
                  <div
                    key={label}
                    style={{
                      ...standardFlowItemStyle,
                      backgroundColor: isHit ? '#ebf8ff' : '#f7fafc',
                      borderColor: isHit ? '#63b3ed' : '#e2e8f0'
                    }}
                  >
                    <span style={standardFlowCheckStyle}>
                      {isHit ? '✔' : ''}
                    </span>
                    <span
                      style={{
                        ...standardFlowColorBoxStyle,
                        backgroundColor: color
                      }}
                    />
                    <span style={standardFlowTextStyle}>{name}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* 页脚 */}
      <footer style={footerStyle}>
        © 2025 视频动作预测平台 | 分片上传 · 动作识别 · 标准流程对比
      </footer>
    </div>
  );
};

// -------------------------- 样式定义 --------------------------
const containerStyle = {
  maxWidth: '1200px',
  margin: '0 auto',
  padding: '20px 16px 40px',
  fontFamily: '"Microsoft YaHei", system-ui, sans-serif',
  color: '#2d3748',
  minHeight: '100vh',
  backgroundColor: '#f7fafc'
};

const headerStyle = {
  textAlign: 'center',
  marginBottom: '24px',
  padding: '20px',
  backgroundColor: 'white',
  borderRadius: '12px',
  boxShadow: '0 1px 3px rgba(0,0,0,0.1)'
};

const titleStyle = {
  fontSize: '28px',
  margin: '0 0 8px 0',
  fontWeight: 600,
  color: '#2d3748'
};

const subtitleStyle = {
  fontSize: '14px',
  margin: 0,
  color: '#718096'
};

const selectedHistoryBannerStyle = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: '12px',
  marginTop: '12px',
  padding: '8px 16px',
  backgroundColor: '#ebf8ff',
  border: '1px solid #90cdf4',
  borderRadius: '6px',
  fontSize: '14px',
  color: '#2b6cb0'
};

const topRowStyle = {
  display: 'flex',
  gap: '20px',
  marginBottom: '20px'
};

const leftCardStyle = {
  flex: 1,
  backgroundColor: '#ffffff',
  borderRadius: '12px',
  padding: '20px',
  boxShadow: '0 1px 3px rgba(0,0,0,0.1)',
  display: 'flex',
  flexDirection: 'column'
};

const rightCardStyle = {
  flex: 1,
  backgroundColor: '#ffffff',
  borderRadius: '12px',
  padding: '20px',
  boxShadow: '0 1px 3px rgba(0,0,0,0.1)',
  display: 'flex',
  flexDirection: 'column'
};

const cardTitleStyle = {
  margin: '0 0 16px 0',
  fontSize: '18px',
  fontWeight: 600,
  color: '#2d3748'
};

const fileSelectAreaStyle = { marginBottom: '16px' };
const fileInputStyle = { display: 'none' };

const fileLabelStyle = {
  display: 'inline-block',
  padding: '10px 20px',
  backgroundColor: '#3182ce',
  color: '#fff',
  borderRadius: '6px',
  cursor: 'pointer',
  fontSize: '14px',
  fontWeight: 500
};

const videoPreviewContainerStyle = {
  marginTop: '16px',
  marginBottom: '16px'
};

const videoFixedWidthWrapperStyle = {
  width: '100%',
  maxWidth: '600px',
  margin: '0 auto',
  borderRadius: '8px',
  overflow: 'hidden',
  backgroundColor: '#000'
};

const videoStyle = {
  width: '100%',
  display: 'block'
};

const previewHintStyle = {
  marginTop: '8px',
  fontSize: '12px',
  color: '#718096',
  textAlign: 'center'
};

const framePredictionStyle = {
  marginTop: '8px',
  fontSize: '14px',
  color: '#2b6cb0',
  padding: '8px 12px',
  backgroundColor: '#ebf8ff',
  borderRadius: '6px',
  textAlign: 'center'
};

const messageStyle = {
  marginTop: '12px',
  fontSize: '14px',
  color: '#4a5568',
  backgroundColor: '#f7fafc',
  borderRadius: '6px',
  padding: '12px',
  minHeight: '20px'
};

const progressContainerStyle = {
  marginTop: '16px'
};

const progressBarBgStyle = {
  height: '8px',
  backgroundColor: '#edf2f7',
  borderRadius: '4px',
  overflow: 'hidden'
};

const progressBarFillStyle = {
  height: '100%',
  backgroundColor: '#48bb78',
  borderRadius: '4px',
  transition: 'width 0.3s'
};

const progressDetailStyle = {
  marginTop: '8px',
  fontSize: '12px',
  color: '#718096'
};

const loadingStyle = {
  display: 'flex',
  alignItems: 'center',
  padding: '12px',
  backgroundColor: '#ebf8ff',
  borderRadius: '6px',
  marginTop: '12px'
};

const spinnerStyle = {
  width: '20px',
  height: '20px',
  borderRadius: '50%',
  border: '2px solid rgba(49,130,206,0.3)',
  borderTopColor: '#3182ce',
  animation: 'spin 1s linear infinite'
};

const loadingTextStyle = {
  marginLeft: '12px',
  fontSize: '14px',
  color: '#2b6cb0'
};

const buttonGroupStyle = {
  display: 'flex',
  gap: '12px',
  marginTop: '16px'
};

const historyHeaderStyle = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  marginBottom: '16px'
};

const historyLoadingStyle = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  padding: '40px 20px',
  color: '#718096',
  fontSize: '14px'
};

const emptyHistoryStyle = {
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
  padding: '40px 20px',
  color: '#718096',
  fontSize: '14px'
};

const emptyHintStyle = {
  marginTop: '8px',
  fontSize: '12px',
  color: '#a0aec0',
  textAlign: 'center'
};

const historyListStyle = {
  flex: 1,
  overflowY: 'auto',
  maxHeight: '500px'
};

const historyItemStyle = {
  backgroundColor: '#ffffff',
  borderRadius: '8px',
  padding: '16px',
  marginBottom: '12px',
  border: '1px solid #e2e8f0',
  cursor: 'pointer',
  transition: 'all 0.2s'
};

const historyItemHeaderStyle = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'flex-start'
};

const historyItemTitleStyle = {
  display: 'flex',
  alignItems: 'center',
  gap: '8px',
  flex: 1
};

const successTagStyle = {
  padding: '2px 8px',
  borderRadius: '12px',
  fontSize: '12px',
  backgroundColor: '#f0fff4',
  color: '#276749',
  border: '1px solid #9ae6b4'
};

const errorTagStyle = {
  padding: '2px 8px',
  borderRadius: '12px',
  fontSize: '12px',
  backgroundColor: '#fff5f5',
  color: '#c53030',
  border: '1px solid #fc8181'
};

const filenameStyle = {
  fontSize: '14px',
  color: '#2d3748',
  fontWeight: 500
};

const selectedBadgeStyle = {
  padding: '2px 6px',
  backgroundColor: '#3182ce',
  color: 'white',
  borderRadius: '4px',
  fontSize: '10px',
  marginLeft: '8px'
};

const historyItemMetaStyle = {
  display: 'flex',
  alignItems: 'center',
  gap: '8px'
};

const timeStyle = {
  fontSize: '12px',
  color: '#a0aec0'
};

const expandIconStyle = {
  fontSize: '12px',
  color: '#3182ce',
  cursor: 'pointer'
};

const historyItemDetailStyle = {
  marginTop: '12px',
  paddingTop: '12px',
  borderTop: '1px solid #e2e8f0',
  fontSize: '13px'
};

const detailRowStyle = {
  marginBottom: '8px',
  display: 'flex',
  alignItems: 'flex-start'
};

const detailLabelStyle = {
  color: '#718096',
  marginRight: '8px',
  minWidth: '80px'
};

const detailValueStyle = {
  color: '#2d3748',
  wordBreak: 'break-word',
  flex: 1
};

const predictionArrayStyle = {
  display: 'flex',
  flexWrap: 'wrap',
  gap: '6px',
  marginTop: '4px'
};

const predictionItemStyle = {
  padding: '2px 6px',
  borderRadius: '4px',
  backgroundColor: '#edf2f7',
  fontSize: '12px',
  color: '#2d3748'
};

const statsSectionStyle = {
  display: 'flex',
  gap: '20px',
  marginBottom: '20px'
};

const statsLeftCardStyle = {
  flex: 2,
  backgroundColor: '#ffffff',
  borderRadius: '12px',
  padding: '20px',
  boxShadow: '0 1px 3px rgba(0,0,0,0.1)'
};

const statsCardTitleStyle = {
  margin: '0 0 16px 0',
  fontSize: '16px',
  fontWeight: 600,
  color: '#2d3748',
  display: 'flex',
  alignItems: 'center',
  gap: '8px'
};

const historySourceBadgeStyle = {
  padding: '2px 8px',
  backgroundColor: '#e6fffa',
  color: '#234e52',
  borderRadius: '4px',
  fontSize: '12px',
  border: '1px solid #81e6d9'
};

const statsTopInnerRowStyle = {
  display: 'flex',
  gap: '20px',
  marginBottom: '20px'
};

const barChartContainerStyle = {
  flex: 2,
  maxHeight: '300px',
  overflowY: 'auto',
  paddingRight: '8px'
};

const barRowStyle = {
  display: 'flex',
  alignItems: 'center',
  marginBottom: '8px',
  height: '24px'
};

const barLabelStyle = {
  width: '200px',
  fontSize: '13px',
  color: '#4a5568',
  paddingRight: '12px',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap'
};

const barOuterStyle = {
  flex: 1,
  height: '8px',
  borderRadius: '4px',
  backgroundColor: '#edf2f7',
  overflow: 'hidden',
  marginRight: '12px'
};

const barInnerStyle = {
  height: '100%',
  borderRadius: '4px',
  transition: 'width 0.3s'
};

const barValueStyle = {
  width: '100px',
  fontSize: '12px',
  color: '#718096',
  textAlign: 'right'
};

const legendContainerStyle = {
  flex: 1,
  maxHeight: '300px',
  overflowY: 'auto',
  padding: '12px',
  backgroundColor: '#f7fafc',
  borderRadius: '8px',
  border: '1px solid #e2e8f0'
};

const legendTitleStyle = {
  fontSize: '13px',
  fontWeight: 600,
  color: '#2d3748',
  marginBottom: '8px'
};

const legendListStyle = {
  display: 'flex',
  flexDirection: 'column',
  gap: '6px'
};

const legendItemStyle = {
  display: 'flex',
  alignItems: 'center',
  fontSize: '12px',
  color: '#4a5568'
};

const legendColorBoxStyle = {
  width: '12px',
  height: '12px',
  borderRadius: '2px',
  marginRight: '8px',
  flexShrink: 0
};

const legendTextStyle = {
  flex: 1,
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap'
};

const timelineWrapperStyle = {
  marginTop: '16px'
};

const timelineContainerStyle = {
  marginTop: '8px'
};

const timelineLabelStyle = {
  fontSize: '12px',
  color: '#718096',
  marginBottom: '8px'
};

const timelineBarOuterStyle = {
  width: '100%',
  borderRadius: '4px',
  overflow: 'hidden',
  display: 'flex',
  backgroundColor: '#e2e8f0',
  height: '20px'
};

const standardFlowCardStyle = {
  flex: 1,
  backgroundColor: '#ffffff',
  borderRadius: '12px',
  padding: '20px',
  boxShadow: '0 1px 3px rgba(0,0,0,0.1)'
};

const standardFlowDescStyle = {
  fontSize: '12px',
  color: '#718096',
  marginBottom: '12px'
};

const standardFlowListStyle = {
  display: 'flex',
  flexDirection: 'column',
  gap: '8px',
  maxHeight: '400px',
  overflowY: 'auto',
  paddingRight: '4px'
};

const standardFlowItemStyle = {
  display: 'flex',
  alignItems: 'center',
  padding: '8px 12px',
  borderRadius: '6px',
  border: '1px solid #e2e8f0',
  fontSize: '13px',
  transition: 'all 0.2s'
};

const standardFlowCheckStyle = {
  width: '16px',
  textAlign: 'center',
  marginRight: '8px',
  color: '#38a169',
  fontWeight: 'bold'
};

const standardFlowColorBoxStyle = {
  width: '12px',
  height: '12px',
  borderRadius: '2px',
  marginRight: '8px',
  flexShrink: 0
};

const standardFlowTextStyle = {
  flex: 1,
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap'
};

const footerStyle = {
  textAlign: 'center',
  fontSize: '12px',
  color: '#a0aec0',
  padding: '20px'
};

export default VideoUpload;