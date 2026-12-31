use std::f32::consts::PI;

pub const FFT_SIZE: usize = 512;
pub const BAND_COUNT: usize = 16;

#[derive(Clone, Debug)]
pub struct SpectrumFrame {
    pub bands: [f32; BAND_COUNT],
    pub left: [f32; BAND_COUNT],
    pub right: [f32; BAND_COUNT],
    pub energy: f32,
    pub beat: f32,
}

pub struct StereoSpectrumAnalyzer {
    sample_rate: f32,
    ring_l: [f32; FFT_SIZE],
    ring_r: [f32; FFT_SIZE],
    cursor: usize,
    filled: usize,
    window: [f32; FFT_SIZE],
    prev_bands: [f32; BAND_COUNT],
    prev_left: [f32; BAND_COUNT],
    prev_right: [f32; BAND_COUNT],
    peak: f32,
    bass_avg: f32,
    beat_pulse: f32,
}

impl StereoSpectrumAnalyzer {
    pub fn new(sample_rate: f32) -> Self {
        let sr = if sample_rate.is_finite() && sample_rate >= 8_000.0 {
            sample_rate
        } else {
            48_000.0
        };
        let mut window = [0.0f32; FFT_SIZE];
        for (i, w) in window.iter_mut().enumerate() {
            *w = 0.5 * (1.0 - (2.0 * PI * i as f32 / (FFT_SIZE - 1) as f32).cos());
        }
        Self {
            sample_rate: sr,
            ring_l: [0.0; FFT_SIZE],
            ring_r: [0.0; FFT_SIZE],
            cursor: 0,
            filled: 0,
            window,
            prev_bands: [0.0; BAND_COUNT],
            prev_left: [0.0; BAND_COUNT],
            prev_right: [0.0; BAND_COUNT],
            peak: 0.22,
            bass_avg: 0.08,
            beat_pulse: 0.0,
        }
    }

    pub fn set_sample_rate(&mut self, sample_rate: f32) {
        if sample_rate.is_finite() && sample_rate >= 8_000.0 {
            self.sample_rate = sample_rate;
        }
    }

    pub fn push_stereo(&mut self, left: f32, right: f32) {
        self.ring_l[self.cursor] = if left.is_finite() { left.clamp(-1.0, 1.0) } else { 0.0 };
        self.ring_r[self.cursor] = if right.is_finite() { right.clamp(-1.0, 1.0) } else { 0.0 };
        self.cursor = (self.cursor + 1) % FFT_SIZE;
        if self.filled < FFT_SIZE {
            self.filled += 1;
        }
    }

    pub fn compute(&mut self) -> SpectrumFrame {
        if self.filled < 64 {
            return SpectrumFrame {
                bands: [0.0; BAND_COUNT],
                left: [0.0; BAND_COUNT],
                right: [0.0; BAND_COUNT],
                energy: 0.0,
                beat: 0.0,
            };
        }

        let mut re_l = [0.0f32; FFT_SIZE];
        let mut im_l = [0.0f32; FFT_SIZE];
        let mut re_r = [0.0f32; FFT_SIZE];
        let mut im_r = [0.0f32; FFT_SIZE];
        let mut re_m = [0.0f32; FFT_SIZE];
        let mut im_m = [0.0f32; FFT_SIZE];

        for i in 0..FFT_SIZE {
            let idx = (self.cursor + i) % FFT_SIZE;
            let w = self.window[i];
            let l = self.ring_l[idx] * w;
            let r = self.ring_r[idx] * w;
            re_l[i] = l;
            re_r[i] = r;
            re_m[i] = 0.5 * (l + r);
        }

        fft_in_place(&mut re_l, &mut im_l);
        fft_in_place(&mut re_r, &mut im_r);
        fft_in_place(&mut re_m, &mut im_m);

        let mag_l = compute_magnitudes(&re_l, &im_l);
        let mag_r = compute_magnitudes(&re_r, &im_r);
        let mag_m = compute_magnitudes(&re_m, &im_m);

        let raw_l = map_log_bands(&mag_l, self.sample_rate);
        let raw_r = map_log_bands(&mag_r, self.sample_rate);
        let raw_m = map_log_bands(&mag_m, self.sample_rate);

        let mut frame_max = 0.0001f32;
        for b in &raw_m {
            if *b > frame_max {
                frame_max = *b;
            }
        }
        for b in &raw_l {
            if *b > frame_max {
                frame_max = *b;
            }
        }
        for b in &raw_r {
            if *b > frame_max {
                frame_max = *b;
            }
        }

        // Smooth AGC with noise floor protection
        self.peak = (self.peak * 0.96).max(frame_max).max(0.06);

        let mut bands = [0.0f32; BAND_COUNT];
        let mut left = [0.0f32; BAND_COUNT];
        let mut right = [0.0f32; BAND_COUNT];
        let mut energy_sum = 0.0f32;

        for i in 0..BAND_COUNT {
            let nl = (raw_l[i] / self.peak).clamp(0.0, 1.0).powf(0.82);
            let nr = (raw_r[i] / self.peak).clamp(0.0, 1.0).powf(0.82);
            let nm = (raw_m[i] / self.peak).clamp(0.0, 1.0).powf(0.82);

            let cl = if nl < 0.015 { 0.0 } else { nl };
            let cr = if nr < 0.015 { 0.0 } else { nr };
            let cm = if nm < 0.015 { 0.0 } else { nm };

            left[i] = smooth_band(self.prev_left[i], cl);
            right[i] = smooth_band(self.prev_right[i], cr);
            bands[i] = smooth_band(self.prev_bands[i], cm);

            self.prev_left[i] = left[i];
            self.prev_right[i] = right[i];
            self.prev_bands[i] = bands[i];
            energy_sum += bands[i];
        }

        let energy = (energy_sum / BAND_COUNT as f32).clamp(0.0, 1.0);
        let bass = (bands[0] + bands[1] + bands[2]) / 3.0;
        self.bass_avg = self.bass_avg * 0.90 + bass * 0.10;
        if bass > self.bass_avg * 1.32 && bass > 0.24 {
            self.beat_pulse = 1.0;
        } else {
            self.beat_pulse = (self.beat_pulse * 0.80).max(0.0);
        }

        SpectrumFrame {
            bands,
            left,
            right,
            energy,
            beat: self.beat_pulse,
        }
    }
}

fn smooth_band(prev: f32, cur: f32) -> f32 {
    if cur >= prev {
        prev * 0.25 + cur * 0.75
    } else {
        prev * 0.68 + cur * 0.32
    }
}

fn compute_magnitudes(re: &[f32; FFT_SIZE], im: &[f32; FFT_SIZE]) -> [f32; FFT_SIZE / 2] {
    let mut mag = [0.0f32; FFT_SIZE / 2];
    let inv = 2.0 / FFT_SIZE as f32;
    for i in 0..(FFT_SIZE / 2) {
        mag[i] = (re[i] * re[i] + im[i] * im[i]).sqrt() * inv;
    }
    mag
}

fn map_log_bands(mag: &[f32; FFT_SIZE / 2], sample_rate: f32) -> [f32; BAND_COUNT] {
    let mut out = [0.0f32; BAND_COUNT];
    let min_freq = 40.0f32;
    let max_freq = (sample_rate * 0.45).min(16_000.0).max(4_000.0);
    let bin_hz = sample_rate / FFT_SIZE as f32;
    let log_ratio = (max_freq / min_freq).ln();

    for b in 0..BAND_COUNT {
        let f0 = min_freq * (log_ratio * (b as f32 / BAND_COUNT as f32)).exp();
        let f1 = min_freq * (log_ratio * ((b + 1) as f32 / BAND_COUNT as f32)).exp();
        let i0 = ((f0 / bin_hz).floor() as usize).clamp(1, (FFT_SIZE / 2) - 1);
        let i1 = ((f1 / bin_hz).ceil() as usize).clamp(i0, (FFT_SIZE / 2) - 1);
        let mut sum = 0.0f32;
        let mut max_v = 0.0f32;
        let count = (i1 - i0 + 1) as f32;
        for &val in &mag[i0..=i1] {
            sum += val;
            if val > max_v {
                max_v = val;
            }
        }
        // Slight high-band tilt so treble stays lively on music tracks
        let tilt = 1.0 + (b as f32 / BAND_COUNT as f32) * 1.15;
        out[b] = ((sum / count) * 0.55 + max_v * 0.45) * tilt;
    }
    out
}

fn fft_in_place(re: &mut [f32; FFT_SIZE], im: &mut [f32; FFT_SIZE]) {
    // Bit-reversal permutation
    let mut j = 0usize;
    for i in 1..FFT_SIZE {
        let mut bit = FFT_SIZE >> 1;
        while j & bit != 0 {
            j ^= bit;
            bit >>= 1;
        }
        j ^= bit;
        if i < j {
            re.swap(i, j);
            im.swap(i, j);
        }
    }

    // Iterative Cooley-Tukey butterfly stages
    let mut len = 2usize;
    while len <= FFT_SIZE {
        let half = len >> 1;
        let ang = -2.0 * PI / len as f32;
        let wlen_re = ang.cos();
        let wlen_im = ang.sin();
        let mut start = 0usize;
        while start < FFT_SIZE {
            let mut w_re = 1.0f32;
            let mut w_im = 0.0f32;
            for k in 0..half {
                let u_idx = start + k;
                let v_idx = u_idx + half;
                let t_re = re[v_idx] * w_re - im[v_idx] * w_im;
                let t_im = re[v_idx] * w_im + im[v_idx] * w_re;
                re[v_idx] = re[u_idx] - t_re;
                im[v_idx] = im[u_idx] - t_im;
                re[u_idx] += t_re;
                im[u_idx] += t_im;
                let next_re = w_re * wlen_re - w_im * wlen_im;
                w_im = w_re * wlen_im + w_im * wlen_re;
                w_re = next_re;
            }
            start += len;
        }
        len <<= 1;
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn silence_produces_zero_spectrum() {
        let mut analyzer = StereoSpectrumAnalyzer::new(48_000.0);
        for _ in 0..FFT_SIZE {
            analyzer.push_stereo(0.0, 0.0);
        }
        let frame = analyzer.compute();
        assert_eq!(frame.energy, 0.0);
        assert_eq!(frame.beat, 0.0);
        assert!(frame.bands.iter().all(|&v| v == 0.0));
    }

    #[test]
    fn low_and_mid_sine_tones_peak_in_expected_bands() {
        let sr = 48_000.0;
        let mut low = StereoSpectrumAnalyzer::new(sr);
        for i in 0..FFT_SIZE {
            let s = (2.0 * PI * 100.0 * i as f32 / sr).sin() * 0.8;
            low.push_stereo(s, s);
        }
        let f_low = low.compute();
        let low_peak = f_low
            .bands
            .iter()
            .enumerate()
            .max_by(|a, b| a.1.partial_cmp(b.1).unwrap())
            .unwrap()
            .0;

        let mut mid = StereoSpectrumAnalyzer::new(sr);
        for i in 0..FFT_SIZE {
            let s = (2.0 * PI * 1500.0 * i as f32 / sr).sin() * 0.8;
            mid.push_stereo(s, s);
        }
        let f_mid = mid.compute();
        let mid_peak = f_mid
            .bands
            .iter()
            .enumerate()
            .max_by(|a, b| a.1.partial_cmp(b.1).unwrap())
            .unwrap()
            .0;

        assert!(low_peak <= 4, "100Hz tone should peak in lower bands, got {}", low_peak);
        assert!(mid_peak > low_peak + 3, "1500Hz tone should peak higher than 100Hz, got {} vs {}", mid_peak, low_peak);
    }

    #[test]
    fn stereo_channels_remain_separated() {
        let sr = 48_000.0;
        let mut analyzer = StereoSpectrumAnalyzer::new(sr);
        for i in 0..FFT_SIZE {
            let s = (2.0 * PI * 440.0 * i as f32 / sr).sin() * 0.9;
            analyzer.push_stereo(s, 0.0);
        }
        let frame = analyzer.compute();
        let sum_l: f32 = frame.left.iter().sum();
        let sum_r: f32 = frame.right.iter().sum();
        assert!(sum_l > 0.5, "Left channel should carry energy, got {}", sum_l);
        assert!(sum_r < 0.01, "Right channel should remain silent, got {}", sum_r);
    }
}
