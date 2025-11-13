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
      setSegmentProgress(prev => ({ ...prev, total: totalSegments }));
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
          setSegmentProgress(prev => ({ ...prev, progress: extractProgress }));
          setMessage(`正在提取视频帧：${currentFrame}/${totalFrames}（${extractProgress}%）`);
        }
      }

      URL.revokeObjectURL(videoUrl);

      if (abortControllerRef.current?.signal.aborted) {
        reject('提取已取消');
      } else {
        resolve(segments);
      }
    });
  };

  // 逐段上传分段到后端
  const uploadSegments = async (segments) => {
    return new Promise(async (resolve, reject) => {
      taskIdsRef.current = [];
      const totalSegments = segments.length;

      for (let i = 0; i < segments.length; i++) {
        if (abortControllerRef.current?.signal.aborted) {
          reject('上传已取消');
          return;
        }

        const { blob, index, frameRange } = segments[i];
        const formData = new FormData();
        formData.append('segment', blob, `segment_${index}.bin`);
        formData.append('segmentIndex', index);
        formData.append('totalSegments', totalSegments);
        formData.append('videoName', file.name); // 原视频文件名（用于后端合并时命名）

        // 更新当前上传分段状态
        setSegmentProgress(prev => {
          const newSegmentStatus = [...prev.segmentStatus];
          newSegmentStatus[index - 1] = 'uploading'; // uploading/pending/success/error
          return {
            ...prev,
            current: index,
            progress: Math.floor(((i + 1) / totalSegments) * 100)
          };
        });
        setMessage(`正在上传分段 ${index}/${totalSegments}（帧范围：${frameRange}，大小：${formatFileSize(blob.size)}）`);

        try {
          // 发起分段上传请求（对接后端分段接口）
          const response = await fetch('http://localhost:8080/api/v1/video-tasks/upload-segment', {
            method: 'POST',
            body: formData,
            signal: abortControllerRef.current?.signal
          });

          if (!response.ok) {
            throw new Error(`分段 ${index} 上传失败，状态码：${response.status}`);
          }

          const data = await response.json();
          if (!data.taskId) {
            throw new Error(`分段 ${index} 上传失败，未返回任务ID`);
          }

          // 记录任务ID，更新状态为成功
          taskIdsRef.current.push(data.taskId);
          setSegmentProgress(prev => {
            const newSegmentStatus = [...prev.segmentStatus];
            newSegmentStatus[index - 1] = 'success';
            return { ...prev, segmentStatus: newSegmentStatus };
          });
          setMessage(`分段 ${index}/${totalSegments} 上传成功，任务ID：${data.taskId}`);

        } catch (err) {
          // 更新状态为失败
          setSegmentProgress(prev => {
            const newSegmentStatus = [...prev.segmentStatus];
            newSegmentStatus[index - 1] = 'error';
            return { ...prev, segmentStatus: newSegmentStatus };
          });
          setMessage(`分段 ${index}/${totalSegments} 上传失败：${err.message}`);
          reject(err);
          return;
        }
      }

      resolve(taskIdsRef.current);
    });
  };

  // 查询合并结果（后端合并完成后返回最终结果）
  const queryMergeResult = async (taskIds) => {
    return new Promise(async (resolve) => {
      const checkInterval = setInterval(async () => {
        try {
          const response = await fetch('http://localhost:8080/api/v1/video-tasks/query-merge-result', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ taskIds })
          });

          const data = await response.json();
          if (data.status === 'SUCCESS') {
            clearInterval(checkInterval);
            resolve(data);
          } else if (data.status === 'FAILURE') {
            clearInterval(checkInterval);
            setMessage(`合并失败：${data.error}`);
            resolve(null);
          } else {
            // 合并中，更新提示
            setMessage(`正在合并分段结果（已处理${data.processedCount}/${data.totalCount}段）`);
          }
        } catch (err) {
          setMessage(`查询合并结果失败：${err.message}`);
        }
      }, 3000); // 每3秒查询一次

      // 超时处理（10分钟超时）
      setTimeout(() => {
        clearInterval(checkInterval);
        setMessage('合并超时，请联系管理员');
        resolve(null);
      }, 10 * 60 * 1000);
    });
  };

  // 取消处理（提取/上传/合并过程中均可取消）
  const cancelProcessing = () => {
    if (isProcessing || isUploading) {
      abortControllerRef.current?.abort();
      setIsProcessing(false);
      setIsUploading(false);
      setMessage('处理已取消');
      setSegmentProgress(prev => ({ ...prev, progress: 0 }));
    }
  };

  // 重试上传（针对失败的分段，简化为重新执行整个流程）
  const retryUpload = () => {
    if (file) {
      handleUpload();
    }
  };

  // 核心处理逻辑：提取帧→上传→查询合并结果
  const handleUpload = async () => {
    if (!file) {
      setMessage('请先选择视频文件！');
      return;
    }

    // 初始化状态
    setIsProcessing(true);
    setIsUploading(false);
    setMessage('准备处理视频...');
    abortControllerRef.current = new AbortController();
    taskIdsRef.current = [];

    try {
      // 步骤1：提取视频帧并分段
      setMessage('正在提取视频帧...');
      const segments = await extractVideoSegments(file);
      if (segments.length === 0) {
        throw new Error('未提取到任何视频帧');
      }

      // 步骤2：逐段上传
      setIsUploading(true);
      setMessage('开始上传分段...');
      const taskIds = await uploadSegments(segments);
      if (taskIds.length === 0) {
        throw new Error('无有效上传任务');
      }

      // 步骤3：查询合并结果
      setMessage('所有分段上传完成，等待后端合并结果...');
      const mergeResult = await queryMergeResult(taskIds);
      if (mergeResult) {
        setMessage('视频处理完成！已合并所有分段特征');
        setResult(mergeResult);
      }

    } catch (err) {
      setMessage(`处理失败：${err.message}`);
    } finally {
      setIsProcessing(false);
      setIsUploading(false);
      abortControllerRef.current = null;
    }
  };

  // 分段状态标签样式（根据状态显示不同颜色）
  const getSegmentStatusLabel = (status, index) => {
    if (!status) return <span key={index} className="segment-status pending">等待</span>;
    switch (status) {
      case 'uploading':
        return <span key={index} className="segment-status uploading">上传中</span>;
      case 'success':
        return <span key={index} className="segment-status success">成功</span>;
      case 'error':
        return <span key={index} className="segment-status error">失败</span>;
      default:
        return <span key={index} className="segment-status pending">等待</span>;
    }
  };

  return (
    <div style={containerStyle}>
      <h2 style={titleStyle}>大视频分段上传处理工具</h2>
      
      {/* 文件选择区域 */}
      <div style={inputContainer}>
        <input
          type="file"
          accept="video/mp4"
          onChange={handleFileSelect}
          style={fileInputStyle}
          id="video-upload"
          disabled={isProcessing || isUploading}
        />
        <label htmlFor="video-upload" style={labelStyle} disabled={isProcessing || isUploading}>
          点击选择MP4视频
        </label>
        {file && (
          <p style={{ marginTop: 10, color: '#666' }}>
            选中文件：{file.name}（{formatFileSize(file.size)}）
          </p>
        )}
      </div>

      {/* 提示信息 */}
      <p style={messageStyle}>{message}</p>

      {/* 进度展示区域（处理中显示） */}
      {(isProcessing || isUploading) && (
        <div style={progressContainerStyle}>
          <div style={progressBarContainerStyle}>
            <div
              style={{
                ...progressBarStyle,
                width: `${segmentProgress.progress}%`,
                backgroundColor: segmentProgress.progress === 100 ? '#4CAF50' : '#2196F3'
              }}
            />
          </div>
          <p style={progressTextStyle}>
            进度：{segmentProgress.progress}%（当前：{segmentProgress.current}/{segmentProgress.total}段）
          </p>
          {/* 分段状态标签 */}
          <div style={segmentStatusContainerStyle}>
            {Array.from({ length: segmentProgress.total }).map((_, index) =>
              getSegmentStatusLabel(segmentProgress.segmentStatus[index], index)
            )}
          </div>
        </div>
      )}

      {/* 操作按钮区域 */}
      <div style={buttonContainerStyle}>
        <button
          onClick={handleUpload}
          disabled={!file || isProcessing || isUploading}
          style={buttonStyle(isProcessing || isUploading, 'primary')}
        >
          {isProcessing || isUploading ? '处理中...' : '开始处理视频'}
        </button>
        {(isProcessing || isUploading) && (
          <button
            onClick={cancelProcessing}
            style={buttonStyle(false, 'cancel')}
          >
            取消
          </button>
        )}
        {!isProcessing && !isUploading && message.includes('失败') && (
          <button
            onClick={retryUpload}
            style={buttonStyle(false, 'retry')}
          >
            重试
          </button>
        )}
      </div>

      {/* 结果展示区域 */}
      {result && (
        <div style={resultStyle}>
          <h3 style={resultTitleStyle}>处理完成！最终结果：</h3>
          <pre style={preStyle}>{JSON.stringify(result, null, 2)}</pre>
          {result.featurePath && (
            <p style={resultInfoStyle}>
              合并后特征路径：{result.featurePath}
            </p>
          )}
          {result.videoPath && (
            <p style={resultInfoStyle}>
              原始视频路径：{result.videoPath}
            </p>
          )}
        </div>
      )}

      {/* 样式补充（内联CSS） */}
      <style jsx global>{`
        .segment-status {
          display: inline-block;
          padding: 4px 8px;
          margin: 0 4px 4px 0;
          border-radius: 4px;
          font-size: 12px;
          color: white;
        }
        .segment-status.pending {
          background-color: #9E9E9E;
        }
        .segment-status.uploading {
          background-color: #2196F3;
        }
        .segment-status.success {
          background-color: #4CAF50;
        }
        .segment-status.error {
          background-color: #F44336;
        }
      `}</style>
    </div>
  );
};

// 样式定义（内联样式，无需外部CSS）
const containerStyle = {
  maxWidth: '900px',
  margin: '0 auto',
  padding: '30px 20px',
  fontFamily: 'Arial, sans-serif',
  backgroundColor: '#fff',
  borderRadius: '8px',
  boxShadow: '0 2px 10px rgba(0,0,0,0.1)',
  marginTop: '30px'
};

const titleStyle = {
  color: '#333',
  textAlign: 'center',
  marginBottom: '30px',
  fontSize: '24px'
};

const inputContainer = {
  margin: '20px 0',
  textAlign: 'center'
};

const fileInputStyle = {
  display: 'none'
};

const labelStyle = {
  padding: '12px 30px',
  border: '2px dashed #666',
  borderRadius: '8px',
  cursor: 'pointer',
  color: '#333',
  transition: 'all 0.3s',
  fontSize: '16px',
  backgroundColor: '#f9f9f9'
};

labelStyle.disabled = {
  opacity: 0.6,
  cursor: 'not-allowed'
};

const messageStyle = {
  color: '#666',
  textAlign: 'center',
  minHeight: '24px',
  fontSize: '15px',
  margin: '10px 0'
};

const progressContainerStyle = {
  margin: '20px 0',
  padding: '15px',
  backgroundColor: '#f5f5f5',
  borderRadius: '8px'
};

const progressBarContainerStyle = {
  height: '8px',
  backgroundColor: '#e0e0e0',
  borderRadius: '4px',
  overflow: 'hidden'
};

const progressBarStyle = {
  height: '100%',
  transition: 'width 0.3s ease'
};

const progressTextStyle = {
  margin: '10px 0',
  color: '#666',
  fontSize: '14px'
};

const segmentStatusContainerStyle = {
  marginTop: '10px',
  flexWrap: 'wrap',
  display: 'flex',
  gap: '6px'
};

const buttonContainerStyle = {
  display: 'flex',
  justifyContent: 'center',
  gap: '15px',
  margin: '20px 0'
};

const buttonStyle = (isDisabled, type) => {
  const baseStyle = {
    padding: '12px 24px',
    borderRadius: '6px',
    border: 'none',
    fontSize: '16px',
    cursor: isDisabled ? 'not-allowed' : 'pointer',
    transition: 'background-color 0.3s'
  };

  switch (type) {
    case 'primary':
      return {
        ...baseStyle,
        backgroundColor: isDisabled ? '#ccc' : '#4CAF50',
        color: 'white'
      };
    case 'cancel':
      return {
        ...baseStyle,
        backgroundColor: '#f44336',
        color: 'white'
      };
    case 'retry':
      return {
        ...baseStyle,
        backgroundColor: '#2196F3',
        color: 'white'
      };
    default:
      return baseStyle;
  }
};

const resultStyle = {
  marginTop: '30px',
  padding: '20px',
  border: '1px solid #eee',
  borderRadius: '8px',
  backgroundColor: '#f9f9f9'
};

const resultTitleStyle = {
  color: '#333',
  marginBottom: '15px',
  fontSize: '18px'
};

const preStyle = {
  whiteSpace: 'pre-wrap',
  wordBreak: 'break-all',
  fontSize: '14px',
  color: '#333',
  backgroundColor: '#fff',
  padding: '15px',
  borderRadius: '4px',
  border: '1px solid #eee'
};

const resultInfoStyle = {
  marginTop: '15px',
  fontSize: '14px',
  color: '#666'
};

export default VideoUpload;