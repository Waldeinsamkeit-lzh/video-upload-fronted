import ffmpeg
import os

def get_video_frame_count_ffmpeg(video_path):
    """
    使用FFmpeg-Python读取视频总帧数
    :param video_path: 视频文件路径
    :return: 总帧数（int），失败返回0
    """
    if not os.path.exists(video_path):
        print(f"错误：视频文件不存在 -> {video_path}")
        return 0
    
    try:
        # 调用ffmpeg获取视频元数据
        probe = ffmpeg.probe(video_path)
        # 查找视频流（忽略音频流）
        video_stream = next((stream for stream in probe["streams"] if stream["codec_type"] == "video"), None)
        
        if not video_stream:
            print("错误：未找到视频流")
            return 0
        
        # 获取总帧数（不同格式的key可能不同，优先取nb_frames）
        total_frames = int(video_stream.get("nb_frames", 0))
        if total_frames == 0:
            # 备选方案：通过duration和r_frame_rate计算
            duration = float(video_stream.get("duration", 0))
            fps = eval(video_stream.get("r_frame_rate", "0/1"))  # 处理"30/1"这类帧率格式
            total_frames = int(duration * fps)
        
        return total_frames
    except Exception as e:
        print(f"错误：读取视频失败 -> {str(e)}")
        return 0

# --------------------------
# 测试代码
# --------------------------
if __name__ == "__main__":
    video_path = r"E:\dataset\video3\2222.mp4"
    frame_count = get_video_frame_count_ffmpeg(video_path)
    if frame_count > 0:
        print(f"视频总帧数：{frame_count}")