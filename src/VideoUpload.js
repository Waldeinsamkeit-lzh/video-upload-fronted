import React, { useState, useRef } from 'react';

const VideoUpload = () => {
  // 原有状态保持不变
  const [file, setFile] = useState(null);               
  const [isProcessing, setIsProcessing] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [result, setResult] = useState(null);           
  const [message, setMessage] = useState('');           
  const [uploadProgress, setUploadProgress] = useState(0);
  const [currentChunk, setCurrentChunk] = useState(0);    
  // 新增：存储预测结果数组
  const [predictionResult, setPredictionResult] = useState(null);
  // 新增：标记是否正在调用SpringBoot接口
  const [isInferencing, setIsInferencing] = useState(false);

  // 引用保持不变
  const totalChunksRef = useRef(0);                     
  const uploadIdRef = useRef('');                       
  const chunkSizeRef = useRef(5 * 1024 * 1024);          // 5MB分片
  const abortControllerRef = useRef(null);              

  // 服务地址（新增SpringBoot接口地址）
  const REMOTE_API_URL = 'http://120.55.94.127:8001'; // FastAPI地址
  const SPRING_BOOT_URL = 'http://localhost:8080/api/v1/video-tasks/upload-video'; // SpringBoot接口地址

  // 处理文件选择（保持原有）
  const handleFileSelect = (e) => {
    const selected = e.target.files[0];
    if (selected) {
      if (selected.type === 'video/mp4') {
        setFile(selected);
        setMessage(`已选择文件: ${selected.name}（大小：${formatFileSize(selected.size)}）`);
        // 重置状态（新增预测结果重置）
        setResult(null);
        setPredictionResult(null);
        setUploadProgress(0);
        setCurrentChunk(0);
        totalChunksRef.current = 0;
        uploadIdRef.current = '';
      } else {
        setMessage('请选择MP4格式的视频文件！');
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

  // 校验是否存在同名视频（保持原有）
  const checkDuplicateVideo = async () => {
    try {
      setMessage(`正在校验是否存在同名视频：${file.name}...`);
      const response = await fetch(`${REMOTE_API_URL}/check/video-exists?filename=${encodeURIComponent(file.name)}`);
      if (!response.ok) throw new Error('校验同名视频失败');
      
      const checkResult = await response.json();
      if (checkResult.exists) {
        setResult({
          video_path: checkResult.video_path,
          file_size: checkResult.file_size
        });
        setMessage(`✅ 已存在同名视频，开始获取预测结果...`);
        // 新增：若存在同名视频，直接调用预测接口
        await callSpringBootInference(checkResult.video_path);
        return true;
      }
      setMessage(`未找到同名视频，开始分片上传...`);
      return false;
    } catch (err) {
      setMessage(`校验同名视频失败：${err.message}，将继续上传`);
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
      setMessage(`初始化成功！共${totalChunksRef.current}个分片，每个分片${formatFileSize(chunkSizeRef.current)}`);
      return true;
    } catch (err) {
      setMessage(`初始化失败：${err.message}`);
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
      setMessage(`分片${chunkIndex + 1}/${totalChunksRef.current}上传成功（${formatFileSize(chunkBlob.size)}）`);
      return true;
    } catch (err) {
      setMessage(`分片${chunkIndex}上传失败：${err.message}`);
      return false;
    }
  };

  // 3. 批量上传所有分片（保持原有）
  const uploadAllChunks = async () => {
    for (let i = 0; i < totalChunksRef.current; i++) {
      if (abortControllerRef.current?.signal.aborted) {
        setMessage('上传已取消');
        return false;
      }

      const success = await uploadSingleChunk(i);
      if (!success) return false;
    }
    return true;
  };

// 仅展示核心修改的函数，其他代码保持不变

// --------------------------
// 修改：调用SpringBoot接口（使用form-data传递videoPath）
// --------------------------
const callSpringBootInference = async (videoPath) => {
  try {
    setIsInferencing(true);
    setMessage('正在调用后端接口进行视频分割和预测...');

    // 创建FormData对象，模拟Postman的form-data格式
    const formData = new FormData();
    formData.append('videoPath', videoPath); // key为videoPath，value为FastAPI返回的视频路径

    // 调用SpringBoot接口，使用form-data传递参数
    const response = await fetch(SPRING_BOOT_URL, {
      method: 'POST',
      body: formData, // 传递FormData对象
      credentials: 'include' // 处理跨域凭证（如需要）
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({ message: '预测接口返回异常' }));
      throw new Error(errorData.message || `HTTP错误：${response.status}`);
    }

    const result = await response.json();
    // 解析后端返回的predictions（你的示例中是字符串，需转为数组）
    if (result.predictions) {
      // 注意：你的接口返回的predictions是字符串（如"[19,19,...]"），需转为数组
      const predictionsArray = JSON.parse(result.predictions);
      setPredictionResult(predictionsArray);
      setMessage('预测完成！已获取结果数组');
    } else {
      throw new Error('预测结果格式异常，未找到predictions字段');
    }
  } catch (err) {
    setMessage(`预测失败：${err.message}`);
    setPredictionResult(null);
  } finally {
    setIsInferencing(false);
  }
};

  // 4. 完成上传并合并（修改：合并后调用预测接口）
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
      setMessage(`上传成功！合并后的视频路径：${data.video_path}`);

      // 新增：上传完成后调用SpringBoot预测接口
      await callSpringBootInference(data.video_path);
      return true;
    } catch (err) {
      setMessage(`合并失败：${err.message}`);
      return false;
    }
  };

  // 总入口：保持原有流程（上传完成后自动触发预测）
  const handleUpload = async () => {
    if (!file) {
      setMessage('请先选择视频文件！');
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
      setMessage(`上传失败：${err.message}`);
    } finally {
      setIsProcessing(false);
      setIsUploading(false);
    }
  };

  // 取消上传（保持原有）
  const handleCancel = () => {
    if (isUploading) {
      abortControllerRef.current?.abort();
      setMessage('正在取消上传...');
    }
  };

  // 渲染部分（新增预测结果展示）
  return (
    <div style={containerStyle}>
      <h2 style={titleStyle}>大视频上传与预测全流程工具</h2>
      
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
          点击选择MP4视频（自动分片为5MB/片，上传后自动预测）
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

      {/* 预测中状态提示（新增） */}
      {isInferencing && (
        <div style={inferenceStatusStyle}>
          ⏳ 正在进行视频分割和动作预测，请稍候...
        </div>
      )}

      {/* 操作按钮 */}
      <div style={buttonsContainer}>
        <button
          onClick={handleUpload}
          disabled={!file || isProcessing}
          style={buttonStyle(isProcessing, false)}
        >
          {isProcessing ? '处理中...' : '一键上传并预测'}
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
      {result && !predictionResult && (
        <div style={resultStyle}>
          <h3>上传完成！</h3>
          <p>远程服务器视频路径：{result.video_path}</p>
          <p>文件大小：{formatFileSize(result.file_size)}</p>
        </div>
      )}

      {/* 预测结果展示（新增） */}
      {predictionResult && (
        <div style={predictionStyle}>
          <h3>📊 预测结果数组</h3>
          <div style={predictionArrayStyle}>
            {Array.isArray(predictionResult) ? (
              predictionResult.map((value, index) => (
                <span key={index} style={predictionItemStyle}>
                  {value}
                </span>
              ))
            ) : (
              <p>预测结果格式异常：{JSON.stringify(predictionResult)}</p>
            )}
          </div>
          <p style={predictionNoteStyle}>
            注：数组元素为视频分割后的动作类别预测结果
          </p>
        </div>
      )}
    </div>
  );
};

// 样式定义（新增预测相关样式）
const containerStyle = {
  maxWidth: '800px',
  margin: '20px auto',
  padding: '20px',
  border: '1px solid #ddd',
  borderRadius: '8px',
  boxShadow: '0 2px 4px rgba(0,0,0,0.1)'
};

const titleStyle = {
  color: '#333',
  textAlign: 'center'
};

const inputContainer = {
  margin: '20px 0'
};

const fileInputStyle = {
  display: 'none'
};

const labelStyle = {
  display: 'inline-block',
  padding: '10px 20px',
  backgroundColor: '#007bff',
  color: 'white',
  borderRadius: '4px',
  cursor: 'pointer',
  transition: 'background-color 0.3s'
};

const messageStyle = {
  color: '#666',
  minHeight: '24px',
  marginTop: '10px'
};

const progressContainer = {
  margin: '20px 0'
};

const progressBarBackground = {
  height: '20px',
  backgroundColor: '#eee',
  borderRadius: '10px',
  overflow: 'hidden'
};

const progressBarFill = {
  height: '100%',
  backgroundColor: '#28a745',
  transition: 'width 0.3s'
};

const progressText = {
  marginTop: '8px',
  fontSize: '14px',
  color: '#666'
};

const buttonsContainer = {
  display: 'flex',
  gap: '10px',
  margin: '20px 0'
};

const buttonStyle = (isDisabled, isCancel) => ({
  padding: '10px 20px',
  border: 'none',
  borderRadius: '4px',
  cursor: isDisabled ? 'not-allowed' : 'pointer',
  backgroundColor: isCancel ? '#dc3545' : '#007bff',
  color: 'white',
  opacity: isDisabled ? 0.7 : 1
});

const resultStyle = {
  marginTop: '20px',
  padding: '15px',
  border: '1px solid #28a745',
  borderRadius: '4px',
  backgroundColor: 'rgba(40, 167, 69, 0.1)'
};

// 新增：预测相关样式
const inferenceStatusStyle = {
  marginTop: '15px',
  padding: '10px',
  color: '#0066cc',
  backgroundColor: 'rgba(0, 102, 204, 0.1)',
  borderRadius: '4px'
};

const predictionStyle = {
  marginTop: '20px',
  padding: '15px',
  border: '1px solid #007bff',
  borderRadius: '4px',
  backgroundColor: 'rgba(0, 123, 255, 0.05)'
};

const predictionArrayStyle = {
  margin: '15px 0',
  padding: '10px',
  backgroundColor: 'white',
  borderRadius: '4px',
  wordBreak: 'break-all'
};

const predictionItemStyle = {
  display: 'inline-block',
  margin: '0 5px 5px 0',
  padding: '3px 8px',
  backgroundColor: '#f0f0f0',
  borderRadius: '3px'
};

const predictionNoteStyle = {
  marginTop: '10px',
  fontSize: '14px',
  color: '#666'
};

export default VideoUpload;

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