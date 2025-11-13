// // import React, { useState } from 'react';

// // const VideoUpload = () => {
// //   // 状态管理
// //   const [file, setFile] = useState(null);       // 选中的视频文件
// //   const [isUploading, setIsUploading] = useState(false);  // 上传中状态
// //   const [result, setResult] = useState(null);   // 后端响应结果
// //   const [message, setMessage] = useState('');   // 提示信息（成功/错误）

// //   // 处理文件选择
// //   const handleFileSelect = (e) => {
// //     const selected = e.target.files[0];
// //     if (selected) {
// //       // 验证文件类型（仅允许MP4）
// //       if (selected.type === 'video/mp4') {
// //         setFile(selected);
// //         setMessage(`已选择文件: ${selected.name}`);
// //       } else {
// //         setMessage('请选择MP4格式的视频文件！');
// //         setFile(null);
// //       }
// //     }
// //   };

// //   // 处理上传逻辑
// //   const handleUpload = async () => {
// //     if (!file) {
// //       setMessage('请先选择视频文件！');
// //       return;
// //     }

// //     setIsUploading(true);
// //     setMessage('正在上传并处理...');
// //     setResult(null);

// //     try {
// //       const formData = new FormData();
// //       formData.append('videoFile', file);  // 与后端接口参数名一致

// //       // 调用后端接口
// //       const response = await fetch('http://localhost:8080/api/v1/video-tasks/upload-video', {
// //         method: 'POST',
// //         body: formData,
// //       });

// //       if (!response.ok) {
// //         throw new Error(`上传失败，状态码: ${response.status}`);
// //       }

// //       const data = await response.json();
// //       setMessage('处理成功！');
// //       setResult(data);  // 保存后端响应结果
// //     } catch (err) {
// //       setMessage(`错误: ${err.message}`);
// //     } finally {
// //       setIsUploading(false);
// //     }
// //   };

// //   return (
// //     <div style={containerStyle}>
// //       <h2 style={titleStyle}>视频上传处理工具</h2>
      
// //       {/* 文件选择区域 */}
// //       <div style={inputContainer}>
// //         <input
// //           type="file"
// //           accept="video/mp4"
// //           onChange={handleFileSelect}
// //           style={fileInputStyle}
// //           id="video-upload"
// //         />
// //         <label htmlFor="video-upload" style={labelStyle}>
// //           点击选择MP4视频
// //         </label>
// //       </div>

// //       {/* 提示信息 */}
// //       <p style={messageStyle}>{message}</p>

// //       {/* 上传按钮 */}
// //       <button
// //         onClick={handleUpload}
// //         disabled={!file || isUploading}
// //         style={buttonStyle(isUploading)}
// //       >
// //         {isUploading ? '处理中...' : '上传并处理视频'}
// //       </button>

// //       {/* 结果展示区域 */}
// //       {result && (
// //         <div style={resultStyle}>
// //           <h3>后端响应结果：</h3>
// //           <pre style={preStyle}>{JSON.stringify(result, null, 2)}</pre>
// //         </div>
// //       )}
// //     </div>
// //   );
// // };

// // // 样式定义（内联样式，避免依赖外部CSS文件）
// // const containerStyle = {
// //   maxWidth: '800px',
// //   margin: '0 auto',
// //   padding: '20px',
// //   fontFamily: 'Arial, sans-serif',
// // };

// // const titleStyle = {
// //   color: '#333',
// //   textAlign: 'center',
// // };

// // const inputContainer = {
// //   margin: '20px 0',
// //   textAlign: 'center',
// // };

// // const fileInputStyle = {
// //   display: 'none', // 隐藏原生input，用label美化
// // };

// // const labelStyle = {
// //   padding: '10px 20px',
// //   border: '2px dashed #666',
// //   borderRadius: '4px',
// //   cursor: 'pointer',
// //   color: '#333',
// //   transition: 'all 0.3s',
// // };

// // const messageStyle = {
// //   color: '#666',
// //   textAlign: 'center',
// //   minHeight: '24px',
// // };

// // const buttonStyle = (isDisabled) => ({
// //   backgroundColor: isDisabled ? '#ccc' : '#4CAF50',
// //   color: 'white',
// //   border: 'none',
// //   padding: '12px 24px',
// //   borderRadius: '4px',
// //   cursor: isDisabled ? 'not-allowed' : 'pointer',
// //   fontSize: '16px',
// //   display: 'block',
// //   margin: '0 auto',
// //   transition: 'background-color 0.3s',
// // });

// // const resultStyle = {
// //   marginTop: '30px',
// //   padding: '15px',
// //   border: '1px solid #ddd',
// //   borderRadius: '4px',
// //   backgroundColor: '#f9f9f9',
// // };

// // const preStyle = {
// //   whiteSpace: 'pre-wrap',
// //   wordBreak: 'break-all',
// //   fontSize: '14px',
// //   color: '#333',
// // };

// // export default VideoUpload;


// import React, { useState, useRef } from 'react';

// const VideoUpload = () => {
//   // 核心状态管理
//   const [file, setFile] = useState(null);               // 选中的视频文件
//   const [isProcessing, setIsProcessing] = useState(false); // 整体处理中（提取帧+上传）
//   const [isUploading, setIsUploading] = useState(false);  // 分段上传中
//   const [result, setResult] = useState(null);           // 最终合并结果
//   const [message, setMessage] = useState('');           // 全局提示信息
//   const [segmentProgress, setSegmentProgress] = useState({
//     current: 0,    // 当前上传分段索引
//     total: 0,      // 总分段数
//     progress: 0,   // 整体进度（0-100）
//     segmentStatus: [] // 每段上传状态（success/error/pending）
//   });
//   const taskIdsRef = useRef([]); // 存储所有分段任务ID（用于查询合并结果）
//   const abortControllerRef = useRef(null); // 中断控制（支持取消上传）
//   const segmentsRef = useRef([]); // 存储提取的分片

//   // 每段提取的帧数（可调整，默认900帧/段）
//   const FRAMES_PER_SEGMENT = 900;

//   // 处理文件选择（仅允许MP4）
//   const handleFileSelect = (e) => {
//     const selected = e.target.files[0];
//     if (selected) {
//       if (selected.type === 'video/mp4') {
//         setFile(selected);
//         setMessage(`已选择文件: ${selected.name}（大小：${formatFileSize(selected.size)}）`);
//         // 重置之前的状态
//         setResult(null);
//         setSegmentProgress({ current: 0, total: 0, progress: 0, segmentStatus: [] });
//         taskIdsRef.current = [];
//         segmentsRef.current = [];
//       } else {
//         setMessage('请选择MP4格式的视频文件！');
//         setFile(null);
//       }
//     }
//   };

//   // 格式化文件大小（B→KB/MB/GB）
//   const formatFileSize = (bytes) => {
//     if (bytes < 1024) return bytes + ' B';
//     if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
//     if (bytes < 1024 * 1024 * 1024) return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
//     return (bytes / (1024 * 1024 * 1024)).toFixed(1) + ' GB';
//   };

//   // 核心：提取视频帧并分段（使用WebCodecs API）
//   const extractVideoSegments = async (videoFile) => {
//     return new Promise(async (resolve, reject) => {
//       const segments = [];
//       const videoUrl = URL.createObjectURL(videoFile);
//       const video = document.createElement('video');
//       video.src = videoUrl;
//       video.preload = 'metadata';

//       // 等待视频元数据加载完成
//       try {
//         await new Promise((resolveMeta) => {
//           video.addEventListener('loadedmetadata', resolveMeta, { once: true });
//           video.addEventListener('error', (err) => reject(`视频加载失败：${err.message}`), { once: true });
//           video.load();
//         });
//       } catch (err) {
//         URL.revokeObjectURL(videoUrl);
//         reject(err);
//         return;
//       }

//       const canvas = document.createElement('canvas');
//       canvas.width = video.videoWidth;
//       canvas.height = video.videoHeight;
//       const ctx = canvas.getContext('2d');

//       const fps = video.videoFrameRate || 30; // 兼容无fps信息的视频
//       const totalFrames = Math.floor(video.duration * fps);
//       if (totalFrames === 0) {
//         URL.revokeObjectURL(videoUrl);
//         reject('无法获取视频帧数，视频可能损坏');
//         return;
//       }

//       // 更新总分段数
//       const totalSegments = Math.ceil(totalFrames / FRAMES_PER_SEGMENT);
//       setSegmentProgress(prev => ({ 
//         ...prev, 
//         total: totalSegments,
//         segmentStatus: Array(totalSegments).fill('pending')
//       }));
//       setMessage(`视频总帧数：${totalFrames}，将分为 ${totalSegments} 段上传（每段${FRAMES_PER_SEGMENT}帧）`);

//       let currentFrame = 0;
//       let segmentFrames = [];

//       // 逐帧提取
//       while (currentFrame < totalFrames && !abortControllerRef.current?.signal.aborted) {
//         // 设置视频当前时间（跳转到目标帧）
//         video.currentTime = currentFrame / fps;

//         // 等待视频帧更新
//         await new Promise((resolveFrame) => {
//           const onTimeUpdate = () => {
//             if (Math.floor(video.currentTime * fps) >= currentFrame) {
//               video.removeEventListener('timeupdate', onTimeUpdate);
//               resolveFrame();
//             }
//           };
//           video.addEventListener('timeupdate', onTimeUpdate);
//         });

//         // 绘制帧到canvas并转为Blob
//         ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
//         const frameBlob = await new Promise((resolveBlob) => {
//           canvas.toBlob(resolveBlob, 'image/jpeg', 0.8); // 0.8为压缩质量，平衡大小和清晰度
//         });
//         segmentFrames.push(frameBlob);

//         currentFrame++;
//         // 分段条件：达到帧数上限 或 已到最后一帧
//         if (segmentFrames.length === FRAMES_PER_SEGMENT || currentFrame === totalFrames) {
//           const segmentBlob = new Blob(segmentFrames, { type: 'application/octet-stream' });
//           segments.push({
//             blob: segmentBlob,
//             index: segments.length + 1, // 分段索引（从1开始）
//             frameRange: `${currentFrame - segmentFrames.length + 1}-${currentFrame}` // 帧范围描述
//           });
//           segmentFrames = [];

//           // 更新提取进度
//           const extractProgress = Math.floor((currentFrame / totalFrames) * 100);
//           setMessage(`正在提取视频帧...(${extractProgress}%)`);
//         }
//       }

//       URL.revokeObjectURL(videoUrl);

//       if (abortControllerRef.current?.signal.aborted) {
//         reject(new Error('提取已取消'));
//         return;
//       }

//       resolve(segments);
//     });
//   };

//   // 上传单个分片
//   const uploadSingleSegment = async (segment) => {
//     return new Promise(async (resolve, reject) => {
//       const formData = new FormData();
//       formData.append('segment', segment.blob);
//       formData.append('index', segment.index);
//       formData.append('totalSegments', segmentProgress.total);

//       try {
//         const response = await fetch('http://localhost:8080/api/v1/video-tasks/upload-segment', {
//           method: 'POST',
//           body: formData,
//           signal: abortControllerRef.current?.signal
//         });

//         if (!response.ok) {
//           throw new Error(`上传失败，状态码: ${response.status}`);
//         }

//         const data = await response.json();
//         resolve(data.taskId);
//       } catch (err) {
//         if (err.name !== 'AbortError') {
//           reject(err);
//         } else {
//           reject(new Error('上传已取消'));
//         }
//       }
//     });
//   };

//   // 串行上传所有分片
//   const uploadSegments = async (segments) => {
//     segmentsRef.current = segments;
//     const total = segments.length;

//     for (let i = 0; i < total; i++) {
//       // 检查是否已取消
//       if (abortControllerRef.current?.signal.aborted) {
//         setMessage('上传已取消');
//         return false;
//       }

//       // 更新当前上传分片索引
//       setSegmentProgress(prev => ({
//         ...prev,
//         current: i + 1
//       }));
//       setMessage(`正在上传分片 ${i + 1}/${total}...`);

//       try {
//         // 上传单个分片
//         const taskId = await uploadSingleSegment(segments[i]);
//         taskIdsRef.current.push(taskId);

//         // 更新分片状态为成功
//         setSegmentProgress(prev => {
//           const newStatus = [...prev.segmentStatus];
//           newStatus[i] = 'success';
//           return {
//             ...prev,
//             segmentStatus: newStatus,
//             progress: Math.floor(((i + 1) / total) * 100)
//           };
//         });
//       } catch (err) {
//         // 更新分片状态为失败
//         setSegmentProgress(prev => {
//           const newStatus = [...prev.segmentStatus];
//           newStatus[i] = 'error';
//           return { ...prev, segmentStatus: newStatus };
//         });
//         setMessage(`分片 ${i + 1} 上传失败: ${err.message}`);
//         return false;
//       }
//     }

//     return true;
//   };

//   // 合并所有分片
//   const mergeSegments = async () => {
//     try {
//       setMessage('正在合并所有分片...');
//       const response = await fetch('http://localhost:8080/api/v1/video-tasks/merge-segments', {
//         method: 'POST',
//         headers: {
//           'Content-Type': 'application/json'
//         },
//         body: JSON.stringify({
//           taskIds: taskIdsRef.current,
//           totalSegments: segmentProgress.total
//         }),
//         signal: abortControllerRef.current?.signal
//       });

//       if (!response.ok) {
//         throw new Error(`合并失败，状态码: ${response.status}`);
//       }

//       const result = await response.json();
//       setResult(result);
//       setMessage('所有分片上传并合并成功！');
//       return true;
//     } catch (err) {
//       setMessage(`合并失败: ${err.message}`);
//       return false;
//     }
//   };

//   // 处理上传逻辑
//   const handleUpload = async () => {
//     if (!file) {
//       setMessage('请先选择视频文件！');
//       return;
//     }

//     // 初始化状态
//     setIsProcessing(true);
//     setIsUploading(true);
//     setMessage('开始处理视频...');
//     setResult(null);
//     taskIdsRef.current = [];
//     abortControllerRef.current = new AbortController();

//     try {
//       // 1. 提取视频分片
//       const segments = await extractVideoSegments(file);
//       if (segments.length === 0) {
//         setMessage('未提取到有效视频分片');
//         return;
//       }

//       // 2. 串行上传所有分片
//       const uploadSuccess = await uploadSegments(segments);
//       if (!uploadSuccess) {
//         return;
//       }

//       // 3. 合并分片
//       await mergeSegments();

//     } catch (err) {
//       if (err.message !== '上传已取消') {
//         setMessage(`处理失败: ${err.message}`);
//       }
//     } finally {
//       setIsProcessing(false);
//       setIsUploading(false);
//     }
//   };

//   // 取消上传
//   const handleCancel = () => {
//     if (isUploading || isProcessing) {
//       abortControllerRef.current?.abort();
//       setMessage('正在取消...');
//     }
//   };

//   return (
//     <div style={containerStyle}>
//       <h2 style={titleStyle}>视频上传处理工具</h2>
      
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
//           点击选择MP4视频
//         </label>
//       </div>

//       {/* 提示信息 */}
//       <p style={messageStyle}>{message}</p>

//       {/* 进度展示 */}
//       {segmentProgress.total > 0 && (
//         <div style={progressContainer}>
//           <div style={progressBarBackground}>
//             <div 
//               style={{
//                 ...progressBarFill,
//                 width: `${segmentProgress.progress}%`
//               }}
//             />
//           </div>
//           <div style={progressText}>
//             进度: {segmentProgress.current}/{segmentProgress.total} 分片 
//             ({segmentProgress.progress}%)
//           </div>
          
//           {/* 分片状态指示器 */}
//           <div style={segmentsIndicator}>
//             {segmentProgress.segmentStatus.map((status, index) => (
//               <span 
//                 key={index} 
//                 style={getSegmentIndicatorStyle(status)}
//                 title={`分片 ${index + 1}: ${status === 'pending' ? '等待中' : status === 'success' ? '成功' : '失败'}`}
//               />
//             ))}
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
//           {isProcessing ? '处理中...' : '上传并处理视频'}
//         </button>
        
//         <button
//           onClick={handleCancel}
//           disabled={!isProcessing}
//           style={buttonStyle(true, true)}
//         >
//           取消
//         </button>
//       </div>

//       {/* 结果展示区域 */}
//       {result && (
//         <div style={resultStyle}>
//           <h3>处理结果：</h3>
//           <pre style={preStyle}>{JSON.stringify(result, null, 2)}</pre>
//         </div>
//       )}
//     </div>
//   );
// };

// // 样式定义
// const containerStyle = {
//   maxWidth: '800px',
//   margin: '0 auto',
//   padding: '20px',
//   fontFamily: 'Arial, sans-serif',
// };

// const titleStyle = {
//   color: '#333',
//   textAlign: 'center',
// };

// const inputContainer = {
//   margin: '20px 0',
//   textAlign: 'center',
// };

// const fileInputStyle = {
//   display: 'none',
// };

// const labelStyle = {
//   padding: '10px 20px',
//   border: '2px dashed #666',
//   borderRadius: '4px',
//   cursor: 'pointer',
//   color: '#333',
//   transition: 'all 0.3s',
// };

// const messageStyle = {
//   color: '#666',
//   textAlign: 'center',
//   minHeight: '24px',
//   margin: '10px 0',
// };

// const progressContainer = {
//   margin: '20px 0',
// };

// const progressBarBackground = {
//   height: '8px',
//   backgroundColor: '#eee',
//   borderRadius: '4px',
//   overflow: 'hidden',
// };

// const progressBarFill = {
//   height: '100%',
//   backgroundColor: '#4CAF50',
//   transition: 'width 0.3s ease',
// };

// const progressText = {
//   textAlign: 'center',
//   margin: '5px 0',
//   fontSize: '14px',
//   color: '#666',
// };

// const segmentsIndicator = {
//   display: 'flex',
//   gap: '4px',
//   justifyContent: 'center',
//   margin: '10px 0',
// };

// const getSegmentIndicatorStyle = (status) => {
//   const base = {
//     width: '8px',
//     height: '8px',
//     borderRadius: '50%',
//   };

//   switch (status) {
//     case 'success':
//       return { ...base, backgroundColor: '#4CAF50' };
//     case 'error':
//       return { ...base, backgroundColor: '#f44336' };
//     default:
//       return { ...base, backgroundColor: '#ccc' };
//   }
// };

// const buttonsContainer = {
//   display: 'flex',
//   gap: '10px',
//   justifyContent: 'center',
//   margin: '20px 0',
// };

// const buttonStyle = (isDisabled, isCancel) => ({
//   backgroundColor: isDisabled 
//     ? '#ccc' 
//     : isCancel ? '#f44336' : '#4CAF50',
//   color: 'white',
//   border: 'none',
//   padding: '12px 24px',
//   borderRadius: '4px',
//   cursor: isDisabled ? 'not-allowed' : 'pointer',
//   fontSize: '16px',
//   transition: 'background-color 0.3s',
// });

// const resultStyle = {
//   marginTop: '30px',
//   padding: '15px',
//   border: '1px solid #ddd',
//   borderRadius: '4px',
//   backgroundColor: '#f9f9f9',
// };

// const preStyle = {
//   whiteSpace: 'pre-wrap',
//   wordBreak: 'break-all',
//   fontSize: '14px',
//   color: '#333',
// };

// export default VideoUpload;

// import React, { useState, useRef } from 'react';

// const VideoUpload = () => {
//   // 状态管理
//   const [file, setFile] = useState(null);               
//   const [isProcessing, setIsProcessing] = useState(false);
//   const [isUploading, setIsUploading] = useState(false);
//   const [result, setResult] = useState(null);           
//   const [message, setMessage] = useState('');           
//   const [uploadProgress, setUploadProgress] = useState(0); // 整体上传进度
//   const [currentChunk, setCurrentChunk] = useState(0);    // 当前上传的分片索引
//   const totalChunksRef = useRef(0);                      // 总分片数
//   const uploadIdRef = useRef('');                        // 上传ID
//   const chunkSizeRef = useRef(5 * 1024 * 1024);          // 分片大小（5MB，与后端一致）
//   const abortControllerRef = useRef(null);               // 中断控制

//   // 远程服务器地址（替换为你的实际地址）
//   const REMOTE_API_URL = 'http://120.55.94.127:8001';

//   // 处理文件选择（仅允许MP4）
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

//   // 格式化文件大小（B→KB/MB/GB）
//   const formatFileSize = (bytes) => {
//     if (bytes < 1024) return bytes + ' B';
//     if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
//     if (bytes < 1024 * 1024 * 1024) return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
//     return (bytes / (1024 * 1024 * 1024)).toFixed(1) + ' GB';
//   };

//   // 1. 初始化分片上传（调用远程服务器 /upload/init）
//   const initUpload = async () => {
//     try {
//       const response = await fetch(`${REMOTE_API_URL}/upload/init`, {
//         method: 'POST',
//         headers: { 'Content-Type': 'application/json' },
//         body: JSON.stringify({
//           filename: file.name,
//           total_size: file.size,
//           chunk_size: chunkSizeRef.current // 告诉后端：分片大小是5MB
//         })
//       });

//       if (!response.ok) throw new Error('初始化上传失败');
//       const data = await response.json();
//       uploadIdRef.current = data.upload_id; // 保存上传ID
//       totalChunksRef.current = data.total_chunks; // 保存总分片数
//       setMessage(`初始化成功！共${totalChunksRef.current}个分片，每个分片${formatFileSize(chunkSizeRef.current)}`);
//       return true;
//     } catch (err) {
//       setMessage(`初始化失败：${err.message}`);
//       return false;
//     }
//   };

//   // 2. 切割并上传单个分片（自动处理切割逻辑）
//   const uploadSingleChunk = async (chunkIndex) => {
//     // 计算当前分片的起始/结束字节
//     const start = chunkIndex * chunkSizeRef.current;
//     const end = Math.min(start + chunkSizeRef.current, file.size);
//     const chunkBlob = file.slice(start, end); // 前端自动切割文件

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

//       // 更新进度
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

//   // 3. 批量上传所有分片（串行上传，避免并发冲突）
//   const uploadAllChunks = async () => {
//     for (let i = 0; i < totalChunksRef.current; i++) {
//       // 检查是否已取消上传
//       if (abortControllerRef.current?.signal.aborted) {
//         setMessage('上传已取消');
//         return false;
//       }

//       // 上传当前分片
//       const success = await uploadSingleChunk(i);
//       if (!success) return false; // 单个分片失败，终止整体上传
//     }
//     return true;
//   };

//   // 4. 完成上传并合并（调用远程服务器 /upload/complete）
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

//   // 总入口：一键上传（自动初始化→切割→上传分片→合并）
//   const handleUpload = async () => {
//     if (!file) {
//       setMessage('请先选择视频文件！');
//       return;
//     }

//     // 初始化状态
//     setIsProcessing(true);
//     setIsUploading(true);
//     setMessage('正在初始化上传...');
//     abortControllerRef.current = new AbortController();

//     try {
//       // 步骤1：初始化上传
//       const initSuccess = await initUpload();
//       if (!initSuccess) return;

//       // 步骤2：上传所有分片
//       const uploadSuccess = await uploadAllChunks();
//       if (!uploadSuccess) return;

//       // 步骤3：合并文件
//       await completeUpload();
//     } catch (err) {
//       setMessage(`上传失败：${err.message}`);
//     } finally {
//       setIsProcessing(false);
//       setIsUploading(false);
//     }
//   };

//   // 取消上传
//   const handleCancel = () => {
//     if (isUploading) {
//       abortControllerRef.current?.abort();
//       setMessage('正在取消上传...');
//     }
//   };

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
//           {isProcessing ? '上传中...' : '一键上传至远程服务器'}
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
//           <h3>上传完成！</h3>
//           <p>远程服务器视频路径：{result.video_path}</p>
//           <p>文件大小：{formatFileSize(result.file_size)}</p>
//           <p>可直接使用该路径调用远程 /extract 接口提取特征</p>
//         </div>
//       )}
//     </div>
//   );
// };

// // 样式定义（与之前一致）
// const containerStyle = {
//   maxWidth: '800px',
//   margin: '0 auto',
//   padding: '20px',
//   fontFamily: 'Arial, sans-serif',
// };

// const titleStyle = {
//   color: '#333',
//   textAlign: 'center',
// };

// const inputContainer = {
//   margin: '20px 0',
//   textAlign: 'center',
// };

// const fileInputStyle = {
//   display: 'none',
// };

// const labelStyle = {
//   padding: '15px 30px',
//   border: '2px dashed #4CAF50',
//   borderRadius: '8px',
//   cursor: 'pointer',
//   color: '#4CAF50',
//   transition: 'all 0.3s',
//   fontSize: '16px',
// };

// const messageStyle = {
//   color: '#666',
//   textAlign: 'center',
//   minHeight: '24px',
//   margin: '10px 0',
//   fontSize: '14px',
// };

// const progressContainer = {
//   margin: '20px 0',
//   borderRadius: '8px',
//   overflow: 'hidden',
// };

// const progressBarBackground = {
//   height: '10px',
//   backgroundColor: '#eee',
//   borderRadius: '4px',
// };

// const progressBarFill = {
//   height: '100%',
//   backgroundColor: '#4CAF50',
//   transition: 'width 0.3s ease',
// };

// const progressText = {
//   textAlign: 'center',
//   margin: '8px 0',
//   fontSize: '14px',
//   color: '#333',
// };

// const buttonsContainer = {
//   display: 'flex',
//   gap: '15px',
//   justifyContent: 'center',
//   margin: '30px 0',
// };

// const buttonStyle = (isDisabled, isCancel) => ({
//   backgroundColor: isDisabled 
//     ? '#ccc' 
//     : isCancel ? '#f44336' : '#4CAF50',
//   color: 'white',
//   border: 'none',
//   padding: '12px 28px',
//   borderRadius: '4px',
//   cursor: isDisabled ? 'not-allowed' : 'pointer',
//   fontSize: '16px',
//   transition: 'background-color 0.3s',
// });

// const resultStyle = {
//   marginTop: '30px',
//   padding: '20px',
//   border: '1px solid #4CAF50',
//   borderRadius: '8px',
//   backgroundColor: '#f9fff9',
//   textAlign: 'center',
// };

// export default VideoUpload;





import React, { useState, useRef, useEffect } from 'react';
import SparkMD5 from 'spark-md5'; // 需要安装：npm install spark-md5

const VideoUpload = () => {
  // 状态管理
  const [file, setFile] = useState(null);               
  const [isProcessing, setIsProcessing] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [result, setResult] = useState(null);           
  const [message, setMessage] = useState('');           
  const [uploadProgress, setUploadProgress] = useState(0); // 整体上传进度
  const [currentChunk, setCurrentChunk] = useState(0);    // 当前上传的分片索引
  const totalChunksRef = useRef(0);                      // 总分片数
  const fileHashRef = useRef('');                        // 文件唯一标识(MD5)
  const chunkSizeRef = useRef(5 * 1024 * 1024);          // 分片大小（5MB，与后端一致）
  const abortControllerRef = useRef(null);               // 中断控制

  // 后端API地址（修改为Spring Boot服务地址）
  const BACKEND_API_URL = 'http://localhost:8080/api/v1/video-tasks';

  // 处理文件选择（仅允许MP4）
  const handleFileSelect = (e) => {
    const selected = e.target.files[0];
    if (selected) {
      if (selected.type === 'video/mp4') {
        setFile(selected);
        setMessage(`已选择文件: ${selected.name}（大小：${formatFileSize(selected.size)}）`);
        // 计算文件MD5（用于后端去重和标识）
        calculateFileHash(selected);
        // 重置状态
        setResult(null);
        setUploadProgress(0);
        setCurrentChunk(0);
        totalChunksRef.current = 0;
        fileHashRef.current = '';
      } else {
        setMessage('请选择MP4格式的视频文件！');
        setFile(null);
      }
    }
  };

  // 计算文件MD5哈希值（用于唯一标识文件）
  const calculateFileHash = (file) => {
    setMessage('正在计算文件哈希值...');
    const fileReader = new FileReader();
    const spark = new SparkMD5.ArrayBuffer();
    const chunkSize = 2 * 1024 * 1024; // 2MB/块读取
    let offset = 0;

    const loadNextChunk = () => {
      const fileSlice = file.slice(offset, offset + chunkSize);
      fileReader.readAsArrayBuffer(fileSlice);
    };

    fileReader.onload = (e) => {
      spark.append(e.target.result);
      offset += chunkSize;
      
      if (offset < file.size) {
        const progress = Math.round((offset / file.size) * 100);
        setMessage(`正在计算文件哈希值...(${progress}%)`);
        loadNextChunk();
      } else {
        fileHashRef.current = spark.end();
        totalChunksRef.current = Math.ceil(file.size / chunkSizeRef.current);
        setMessage(`文件哈希计算完成: ${fileHashRef.current}，共${totalChunksRef.current}个分片`);
      }
    };

    loadNextChunk();
  };

  // 格式化文件大小（B→KB/MB/GB）
  const formatFileSize = (bytes) => {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    if (bytes < 1024 * 1024 * 1024) return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
    return (bytes / (1024 * 1024 * 1024)).toFixed(1) + ' GB';
  };

  // 检查分片上传状态（断点续传支持）
  const checkChunkStatus = async () => {
    try {
      const response = await fetch(`${BACKEND_API_URL}/chunk-status?fileHash=${fileHashRef.current}`);
      
      if (!response.ok) throw new Error('查询分片状态失败');
      
      const task = await response.json();
      if (task && task.uploadedChunks > 0) {
        setCurrentChunk(task.uploadedChunks);
        const progress = Math.round((task.uploadedChunks / task.totalChunks) * 100);
        setUploadProgress(progress);
        setMessage(`检测到已上传${task.uploadedChunks}/${task.totalChunks}个分片，将继续上传`);
        return task.uploadedChunks;
      }
    } catch (err) {
      setMessage(`查询分片状态失败：${err.message}，将从头开始上传`);
    }
    return 0;
  };

  // 上传单个分片
  const uploadSingleChunk = async (chunkIndex) => {
    // 计算当前分片的起始/结束字节
    const start = chunkIndex * chunkSizeRef.current;
    const end = Math.min(start + chunkSizeRef.current, file.size);
    const chunkBlob = file.slice(start, end);

    const formData = new FormData();
    formData.append('fileName', file.name);
    formData.append('fileHash', fileHashRef.current);
    formData.append('chunkNumber', chunkIndex);
    formData.append('totalChunks', totalChunksRef.current);
    formData.append('chunk', chunkBlob); // 分片文件

    try {
      const response = await fetch(`${BACKEND_API_URL}/upload-chunk`, {
        method: 'POST',
        body: formData,
        signal: abortControllerRef.current?.signal
      });

      if (!response.ok) {
        throw new Error(`分片${chunkIndex}上传失败`);
      }

      // 更新进度
      const progress = Math.round(((chunkIndex + 1) / totalChunksRef.current) * 100);
      setUploadProgress(progress);
      setCurrentChunk(chunkIndex + 1);
      setMessage(`分片${chunkIndex + 1}/${totalChunksRef.current}上传成功（${formatFileSize(chunkBlob.size)}）`);
      return true;
    } catch (err) {
      setMessage(`分片${chunkIndex}上传失败：${err.message}`);
      return false;
    }
  };

  // 批量上传所有分片（从上次中断处继续）
  const uploadAllChunks = async (startIndex = 0) => {
    for (let i = startIndex; i < totalChunksRef.current; i++) {
      // 检查是否已取消上传
      if (abortControllerRef.current?.signal.aborted) {
        setMessage('上传已取消');
        return false;
      }

      // 上传当前分片
      const success = await uploadSingleChunk(i);
      if (!success) return false; // 单个分片失败，终止整体上传
    }
    return true;
  };

  // 合并分片
  const mergeChunks = async () => {
    try {
      setMessage('正在合并分片...');
      const response = await fetch(`${BACKEND_API_URL}/merge-chunks?fileHash=${fileHashRef.current}`, {
        method: 'POST'
      });

      if (!response.ok) throw new Error('合并文件失败');
      
      const task = await response.json();
      setResult(task);
      setMessage(`上传成功！视频处理任务已创建，ID: ${task.id}`);
      return true;
    } catch (err) {
      setMessage(`合并失败：${err.message}`);
      return false;
    }
  };

  // 总入口：一键上传（检查状态→上传分片→合并）
  const handleUpload = async () => {
    if (!file || !fileHashRef.current) {
      setMessage('请先选择视频文件并等待哈希计算完成！');
      return;
    }

    // 初始化状态
    setIsProcessing(true);
    setIsUploading(true);
    setMessage('正在准备上传...');
    abortControllerRef.current = new AbortController();

    try {
      // 步骤1：检查分片上传状态（支持断点续传）
      const startIndex = await checkChunkStatus();

      // 步骤2：上传所有分片（从上次中断处开始）
      const uploadSuccess = await uploadAllChunks(startIndex);
      if (!uploadSuccess) return;

      // 步骤3：合并文件
      await mergeChunks();
    } catch (err) {
      setMessage(`上传失败：${err.message}`);
    } finally {
      setIsProcessing(false);
      setIsUploading(false);
    }
  };

  // 取消上传
  const handleCancel = () => {
    if (isUploading) {
      abortControllerRef.current?.abort();
      setMessage('正在取消上传...');
    }
  };

  return (
    <div style={containerStyle}>
      <h2 style={titleStyle}>大视频自动分片上传工具</h2>
      
      {/* 文件选择区域 */}
      <div style={inputContainer}>
        <input
          type="file"
          accept="video/mp4"
          onChange={handleFileSelect}
          style={fileInputStyle}
          id="video-upload"
          disabled={isProcessing}
        />
        <label htmlFor="video-upload" style={labelStyle}>
          点击选择MP4视频（自动分片为5MB/片）
        </label>
      </div>

      {/* 提示信息 */}
      <p style={messageStyle}>{message}</p>

      {/* 上传进度条 */}
      {isUploading && (
        <div style={progressContainer}>
          <div style={progressBarBackground}>
            <div 
              style={{
                ...progressBarFill,
                width: `${uploadProgress}%`
              }}
            />
          </div>
          <div style={progressText}>
            上传进度: {uploadProgress}% | 当前分片: {currentChunk}/{totalChunksRef.current}
          </div>
        </div>
      )}

      {/* 操作按钮 */}
      <div style={buttonsContainer}>
        <button
          onClick={handleUpload}
          disabled={!file || isProcessing || !fileHashRef.current}
          style={buttonStyle(isProcessing || !file || !fileHashRef.current, false)}
        >
          {isProcessing ? '上传中...' : '上传并处理视频'}
        </button>
        
        <button
          onClick={handleCancel}
          disabled={!isUploading}
          style={buttonStyle(true, true)}
        >
          取消上传
        </button>
      </div>

      {/* 上传结果 */}
      {result && (
        <div style={resultStyle}>
          <h3>处理完成！</h3>
          <p>任务ID：{result.id}</p>
          <p>视频名称：{result.videoName}</p>
          <p>状态：{result.status}</p>
          {result.status === 'SUCCESS' && (
            <>
              <p>特征文件路径：{result.npyPath}</p>
              <p>预测结果：{result.predictions}</p>
            </>
          )}
        </div>
      )}
    </div>
  );
};

// 样式定义
const containerStyle = {
  maxWidth: '800px',
  margin: '0 auto',
  padding: '20px',
  fontFamily: 'Arial, sans-serif',
};

const titleStyle = {
  color: '#333',
  textAlign: 'center',
};

const inputContainer = {
  margin: '20px 0',
  textAlign: 'center',
};

const fileInputStyle = {
  display: 'none',
};

const labelStyle = {
  padding: '15px 30px',
  border: '2px dashed #4CAF50',
  borderRadius: '8px',
  cursor: 'pointer',
  color: '#4CAF50',
  transition: 'all 0.3s',
  fontSize: '16px',
};

const messageStyle = {
  color: '#666',
  textAlign: 'center',
  minHeight: '24px',
  margin: '10px 0',
  fontSize: '14px',
};

const progressContainer = {
  margin: '20px 0',
  borderRadius: '8px',
  overflow: 'hidden',
};

const progressBarBackground = {
  height: '10px',
  backgroundColor: '#eee',
  borderRadius: '4px',
};

const progressBarFill = {
  height: '100%',
  backgroundColor: '#4CAF50',
  transition: 'width 0.3s ease',
};

const progressText = {
  textAlign: 'center',
  margin: '8px 0',
  fontSize: '14px',
  color: '#333',
};

const buttonsContainer = {
  display: 'flex',
  gap: '15px',
  justifyContent: 'center',
  margin: '30px 0',
};

const buttonStyle = (isDisabled, isCancel) => ({
  backgroundColor: isDisabled 
    ? '#ccc' 
    : isCancel ? '#f44336' : '#4CAF50',
  color: 'white',
  border: 'none',
  padding: '12px 28px',
  borderRadius: '4px',
  cursor: isDisabled ? 'not-allowed' : 'pointer',
  fontSize: '16px',
  transition: 'background-color 0.3s',
});

const resultStyle = {
  marginTop: '30px',
  padding: '20px',
  border: '1px solid #4CAF50',
  borderRadius: '8px',
  backgroundColor: '#f9fff9',
  textAlign: 'center',
};

export default VideoUpload;