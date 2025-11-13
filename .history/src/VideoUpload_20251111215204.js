// import React, { useState } from 'react';

// const VideoUpload = () => {
//   // 状态管理
//   const [file, setFile] = useState(null);       // 选中的视频文件
//   const [isUploading, setIsUploading] = useState(false);  // 上传中状态
//   const [result, setResult] = useState(null);   // 后端响应结果
//   const [message, setMessage] = useState('');   // 提示信息（成功/错误）

//   // 处理文件选择
//   const handleFileSelect = (e) => {
//     const selected = e.target.files[0];
//     if (selected) {
//       // 验证文件类型（仅允许MP4）
//       if (selected.type === 'video/mp4') {
//         setFile(selected);
//         setMessage(`已选择文件: ${selected.name}`);
//       } else {
//         setMessage('请选择MP4格式的视频文件！');
//         setFile(null);
//       }
//     }
//   };

//   // 处理上传逻辑
//   const handleUpload = async () => {
//     if (!file) {
//       setMessage('请先选择视频文件！');
//       return;
//     }

//     setIsUploading(true);
//     setMessage('正在上传并处理...');
//     setResult(null);

//     try {
//       const formData = new FormData();
//       formData.append('videoFile', file);  // 与后端接口参数名一致

//       // 调用后端接口
//       const response = await fetch('http://localhost:8080/api/v1/video-tasks/upload-video', {
//         method: 'POST',
//         body: formData,
//       });

//       if (!response.ok) {
//         throw new Error(`上传失败，状态码: ${response.status}`);
//       }

//       const data = await response.json();
//       setMessage('处理成功！');
//       setResult(data);  // 保存后端响应结果
//     } catch (err) {
//       setMessage(`错误: ${err.message}`);
//     } finally {
//       setIsUploading(false);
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
//         />
//         <label htmlFor="video-upload" style={labelStyle}>
//           点击选择MP4视频
//         </label>
//       </div>

//       {/* 提示信息 */}
//       <p style={messageStyle}>{message}</p>

//       {/* 上传按钮 */}
//       <button
//         onClick={handleUpload}
//         disabled={!file || isUploading}
//         style={buttonStyle(isUploading)}
//       >
//         {isUploading ? '处理中...' : '上传并处理视频'}
//       </button>

//       {/* 结果展示区域 */}
//       {result && (
//         <div style={resultStyle}>
//           <h3>后端响应结果：</h3>
//           <pre style={preStyle}>{JSON.stringify(result, null, 2)}</pre>
//         </div>
//       )}
//     </div>
//   );
// };

// // 样式定义（内联样式，避免依赖外部CSS文件）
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
//   display: 'none', // 隐藏原生input，用label美化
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
// };

// const buttonStyle = (isDisabled) => ({
//   backgroundColor: isDisabled ? '#ccc' : '#4CAF50',
//   color: 'white',
//   border: 'none',
//   padding: '12px 24px',
//   borderRadius: '4px',
//   cursor: isDisabled ? 'not-allowed' : 'pointer',
//   fontSize: '16px',
//   display: 'block',
//   margin: '0 auto',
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


import React, { useState, useRef } from 'react';

const VideoUpload = () => {
  // 核心状态管理
  const [file, setFile] = useState(null);               // 选中的视频文件
  const [isProcessing, setIsProcessing] = useState(false); // 整体处理中（提取帧+上传）
  const [isUploading, setIsUploading] = useState(false);  // 分段上传中
  const [result, setResult] = useState(null);           // 最终合并结果
  const [message, setMessage] = useState('');           // 全局提示信息
  const [segmentProgress, setSegmentProgress] = useState({
    current: 0,    // 当前上传分段索引
    total: 0,      // 总分段数
    progress: 0,   // 整体进度（0-100）
    segmentStatus: [] // 每段上传状态（success/error/pending）
  });
  const taskIdsRef = useRef([]); // 存储所有分段任务ID（用于查询合并结果）
  const abortControllerRef = useRef(null); // 中断控制（支持取消上传）
  const segmentsRef = useRef([]); // 存储提取的分片

  // 每段提取的帧数（可调整，默认900帧/段）
  const FRAMES_PER_SEGMENT = 900;

  // 处理文件选择（仅允许MP4）
  const handleFileSelect = (e) => {
    const selected = e.target.files[0];
    if (selected) {
      if (selected.type === 'video/mp4') {
        setFile(selected);
        setMessage(`已选择文件: ${selected.name}（大小：${formatFileSize(selected.size)}）`);
        // 重置之前的状态
        setResult(null);
        setSegmentProgress({ current: 0, total: 0, progress: 0, segmentStatus: [] });
        taskIdsRef.current = [];
        segmentsRef.current = [];
      } else {
        setMessage('请选择MP4格式的视频文件！');
        setFile(null);
      }
    }
  };

  // 格式化文件大小（B→KB/MB/GB）
  const formatFileSize = (bytes) => {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    if (bytes < 1024 * 1024 * 1024) return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
    return (bytes / (1024 * 1024 * 1024)).toFixed(1) + ' GB';
  };

  // 核心：提取视频帧并分段（使用WebCodecs API）
  const extractVideoSegments = async (videoFile) => {
    return new Promise(async (resolve, reject) => {
      const segments = [];
      const videoUrl = URL.createObjectURL(videoFile);
      const video = document.createElement('video');
      video.src = videoUrl;
      video.preload = 'metadata';

      // 等待视频元数据加载完成
      try {
        await new Promise((resolveMeta) => {
          video.addEventListener('loadedmetadata', resolveMeta, { once: true });
          video.addEventListener('error', (err) => reject(`视频加载失败：${err.message}`), { once: true });
          video.load();
        });
      } catch (err) {
        URL.revokeObjectURL(videoUrl);
        reject(err);
        return;
      }

      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d');

      const fps = video.videoFrameRate || 30; // 兼容无fps信息的视频
      const totalFrames = Math.floor(video.duration * fps);
      if (totalFrames === 0) {
        URL.revokeObjectURL(videoUrl);
        reject('无法获取视频帧数，视频可能损坏');
        return;
      }

      // 更新总分段数
      const totalSegments = Math.ceil(totalFrames / FRAMES_PER_SEGMENT);
      setSegmentProgress(prev => ({ 
        ...prev, 
        total: totalSegments,
        segmentStatus: Array(totalSegments).fill('pending')
      }));
      setMessage(`视频总帧数：${totalFrames}，将分为 ${totalSegments} 段上传（每段${FRAMES_PER_SEGMENT}帧）`);

      let currentFrame = 0;
      let segmentFrames = [];

      // 逐帧提取
      while (currentFrame < totalFrames && !abortControllerRef.current?.signal.aborted) {
        // 设置视频当前时间（跳转到目标帧）
        video.currentTime = currentFrame / fps;

        // 等待视频帧更新
        await new Promise((resolveFrame) => {
          const onTimeUpdate = () => {
            if (Math.floor(video.currentTime * fps) >= currentFrame) {
              video.removeEventListener('timeupdate', onTimeUpdate);
              resolveFrame();
            }
          };
          video.addEventListener('timeupdate', onTimeUpdate);
        });

        // 绘制帧到canvas并转为Blob
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const frameBlob = await new Promise((resolveBlob) => {
          canvas.toBlob(resolveBlob, 'image/jpeg', 0.8); // 0.8为压缩质量，平衡大小和清晰度
        });
        segmentFrames.push(frameBlob);

        currentFrame++;
        // 分段条件：达到帧数上限 或 已到最后一帧
        if (segmentFrames.length === FRAMES_PER_SEGMENT || currentFrame === totalFrames) {
          const segmentBlob = new Blob(segmentFrames, { type: 'application/octet-stream' });
          segments.push({
            blob: segmentBlob,
            index: segments.length + 1, // 分段索引（从1开始）
            frameRange: `${currentFrame - segmentFrames.length + 1}-${currentFrame}` // 帧范围描述
          });
          segmentFrames = [];

          // 更新提取进度
          const extractProgress = Math.floor((currentFrame / totalFrames) * 100);
          setMessage(`正在提取视频帧...(${extractProgress}%)`);
        }
      }

      URL.revokeObjectURL(videoUrl);

      if (abortControllerRef.current?.signal.aborted) {
        reject(new Error('提取已取消'));
        return;
      }

      resolve(segments);
    });
  };

  // 上传单个分片
  const uploadSingleSegment = async (segment) => {
    return new Promise(async (resolve, reject) => {
      const formData = new FormData();
      formData.append('segment', segment.blob);
      formData.append('index', segment.index);
      formData.append('totalSegments', segmentProgress.total);

      try {
        const response = await fetch('http://localhost:8080/api/v1/video-tasks/upload-segment', {
          method: 'POST',
          body: formData,
          signal: abortControllerRef.current?.signal
        });

        if (!response.ok) {
          throw new Error(`上传失败，状态码: ${response.status}`);
        }

        const data = await response.json();
        resolve(data.taskId);
      } catch (err) {
        if (err.name !== 'AbortError') {
          reject(err);
        } else {
          reject(new Error('上传已取消'));
        }
      }
    });
  };

  // 串行上传所有分片
  const uploadSegments = async (segments) => {
    segmentsRef.current = segments;
    const total = segments.length;

    for (let i = 0; i < total; i++) {
      // 检查是否已取消
      if (abortControllerRef.current?.signal.aborted) {
        setMessage('上传已取消');
        return false;
      }

      // 更新当前上传分片索引
      setSegmentProgress(prev => ({
        ...prev,
        current: i + 1
      }));
      setMessage(`正在上传分片 ${i + 1}/${total}...`);

      try {
        // 上传单个分片
        const taskId = await uploadSingleSegment(segments[i]);
        taskIdsRef.current.push(taskId);

        // 更新分片状态为成功
        setSegmentProgress(prev => {
          const newStatus = [...prev.segmentStatus];
          newStatus[i] = 'success';
          return {
            ...prev,
            segmentStatus: newStatus,
            progress: Math.floor(((i + 1) / total) * 100)
          };
        });
      } catch (err) {
        // 更新分片状态为失败
        setSegmentProgress(prev => {
          const newStatus = [...prev.segmentStatus];
          newStatus[i] = 'error';
          return { ...prev, segmentStatus: newStatus };
        });
        setMessage(`分片 ${i + 1} 上传失败: ${err.message}`);
        return false;
      }
    }

    return true;
  };

  // 合并所有分片
  const mergeSegments = async () => {
    try {
      setMessage('正在合并所有分片...');
      const response = await fetch('http://localhost:8080/api/v1/video-tasks/merge-segments', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          taskIds: taskIdsRef.current,
          totalSegments: segmentProgress.total
        }),
        signal: abortControllerRef.current?.signal
      });

      if (!response.ok) {
        throw new Error(`合并失败，状态码: ${response.status}`);
      }

      const result = await response.json();
      setResult(result);
      setMessage('所有分片上传并合并成功！');
      return true;
    } catch (err) {
      setMessage(`合并失败: ${err.message}`);
      return false;
    }
  };

  // 处理上传逻辑
  const handleUpload = async () => {
    if (!file) {
      setMessage('请先选择视频文件！');
      return;
    }

    // 初始化状态
    setIsProcessing(true);
    setIsUploading(true);
    setMessage('开始处理视频...');
    setResult(null);
    taskIdsRef.current = [];
    abortControllerRef.current = new AbortController();

    try {
      // 1. 提取视频分片
      const segments = await extractVideoSegments(file);
      if (segments.length === 0) {
        setMessage('未提取到有效视频分片');
        return;
      }

      // 2. 串行上传所有分片
      const uploadSuccess = await uploadSegments(segments);
      if (!uploadSuccess) {
        return;
      }

      // 3. 合并分片
      await mergeSegments();

    } catch (err) {
      if (err.message !== '上传已取消') {
        setMessage(`处理失败: ${err.message}`);
      }
    } finally {
      setIsProcessing(false);
      setIsUploading(false);
    }
  };

  // 取消上传
  const handleCancel = () => {
    if (isUploading || isProcessing) {
      abortControllerRef.current?.abort();
      setMessage('正在取消...');
    }
  };

  return (
    <div style={containerStyle}>
      <h2 style={titleStyle}>视频上传处理工具</h2>
      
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
          点击选择MP4视频
        </label>
      </div>

      {/* 提示信息 */}
      <p style={messageStyle}>{message}</p>

      {/* 进度展示 */}
      {segmentProgress.total > 0 && (
        <div style={progressContainer}>
          <div style={progressBarBackground}>
            <div 
              style={{
                ...progressBarFill,
                width: `${segmentProgress.progress}%`
              }}
            />
          </div>
          <div style={progressText}>
            进度: {segmentProgress.current}/{segmentProgress.total} 分片 
            ({segmentProgress.progress}%)
          </div>
          
          {/* 分片状态指示器 */}
          <div style={segmentsIndicator}>
            {segmentProgress.segmentStatus.map((status, index) => (
              <span 
                key={index} 
                style={getSegmentIndicatorStyle(status)}
                title={`分片 ${index + 1}: ${status === 'pending' ? '等待中' : status === 'success' ? '成功' : '失败'}`}
              />
            ))}
          </div>
        </div>
      )}

      {/* 操作按钮 */}
      <div style={buttonsContainer}>
        <button
          onClick={handleUpload}
          disabled={!file || isProcessing}
          style={buttonStyle(isProcessing, false)}
        >
          {isProcessing ? '处理中...' : '上传并处理视频'}
        </button>
        
        <button
          onClick={handleCancel}
          disabled={!isProcessing}
          style={buttonStyle(true, true)}
        >
          取消
        </button>
      </div>

      {/* 结果展示区域 */}
      {result && (
        <div style={resultStyle}>
          <h3>处理结果：</h3>
          <pre style={preStyle}>{JSON.stringify(result, null, 2)}</pre>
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
  padding: '10px 20px',
  border: '2px dashed #666',
  borderRadius: '4px',
  cursor: 'pointer',
  color: '#333',
  transition: 'all 0.3s',
};

const messageStyle = {
  color: '#666',
  textAlign: 'center',
  minHeight: '24px',
  margin: '10px 0',
};

const progressContainer = {
  margin: '20px 0',
};

const progressBarBackground = {
  height: '8px',
  backgroundColor: '#eee',
  borderRadius: '4px',
  overflow: 'hidden',
};

const progressBarFill = {
  height: '100%',
  backgroundColor: '#4CAF50',
  transition: 'width 0.3s ease',
};

const progressText = {
  textAlign: 'center',
  margin: '5px 0',
  fontSize: '14px',
  color: '#666',
};

const segmentsIndicator = {
  display: 'flex',
  gap: '4px',
  justifyContent: 'center',
  margin: '10px 0',
};

const getSegmentIndicatorStyle = (status) => {
  const base = {
    width: '8px',
    height: '8px',
    borderRadius: '50%',
  };

  switch (status) {
    case 'success':
      return { ...base, backgroundColor: '#4CAF50' };
    case 'error':
      return { ...base, backgroundColor: '#f44336' };
    default:
      return { ...base, backgroundColor: '#ccc' };
  }
};

const buttonsContainer = {
  display: 'flex',
  gap: '10px',
  justifyContent: 'center',
  margin: '20px 0',
};

const buttonStyle = (isDisabled, isCancel) => ({
  backgroundColor: isDisabled 
    ? '#ccc' 
    : isCancel ? '#f44336' : '#4CAF50',
  color: 'white',
  border: 'none',
  padding: '12px 24px',
  borderRadius: '4px',
  cursor: isDisabled ? 'not-allowed' : 'pointer',
  fontSize: '16px',
  transition: 'background-color 0.3s',
});

const resultStyle = {
  marginTop: '30px',
  padding: '15px',
  border: '1px solid #ddd',
  borderRadius: '4px',
  backgroundColor: '#f9f9f9',
};

const preStyle = {
  whiteSpace: 'pre-wrap',
  wordBreak: 'break-all',
  fontSize: '14px',
  color: '#333',
};

export default VideoUpload;