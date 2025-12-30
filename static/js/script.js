document.addEventListener('DOMContentLoaded', function() {
    const reviewInput = document.getElementById('review-input');
    const analyzeBtn = document.getElementById('analyze-btn');
    const resultSection = document.getElementById('result-section');
    const loader = document.getElementById('loader');
    const sentimentBox = document.getElementById('sentiment-box');
    const sentimentText = document.getElementById('sentiment-text');
    const confidenceText = document.getElementById('confidence');
    const positiveKeywords = document.getElementById('positive-keywords');
    const negativeKeywords = document.getElementById('negative-keywords');
    
    
    const ctx = document.getElementById('sentiment-chart').getContext('2d');
    let sentimentChart = null;
    
    
    analyzeBtn.addEventListener('click', analyzeSentiment);
    reviewInput.addEventListener('keypress', function(e) {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            analyzeSentiment();
        }
    });
    
    function analyzeSentiment() {
        const review = reviewInput.value.trim();
        
        if (review === '') {
            alert('❌ Silakan masukkan ulasan terlebih dahulu!');
            reviewInput.focus();
            return;
        }
        
        
        loader.style.display = 'block';
        resultSection.style.display = 'block';
        analyzeBtn.disabled = true;
        analyzeBtn.textContent = 'Menganalisis...';
        
        
        sentimentText.textContent = 'Menganalisis...';
        confidenceText.textContent = 'Kepercayaan: -%';
        positiveKeywords.innerHTML = '-';
        negativeKeywords.innerHTML = '-';
        sentimentBox.className = 'sentiment-box';
        
        
        fetch('/predict', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ review: review })
        })
        .then(response => response.json())
        .then(data => {
            if (data.error) {
                throw new Error(data.error);
            }
            
            
            sentimentText.textContent = data.sentiment;
            confidenceText.textContent = `Kepercayaan: ${data.confidence}%`;
            
            
            if (data.sentiment === 'Positif') {
                sentimentBox.classList.add('positive');
                sentimentText.style.background = '-webkit-linear-gradient(to right, #00c853, #1de9b6)';
            } else {
                sentimentBox.classList.add('negative');
                sentimentText.style.background = '-webkit-linear-gradient(to right, #ff1744, #ff5252)';
            }
            
            
            if (data.highlight_pos && data.highlight_pos.length > 0) {
                positiveKeywords.innerHTML = data.highlight_pos.map(word => 
                    `<span class="keyword-tag">${word}</span>`
                ).join(' ');
            } else {
                positiveKeywords.innerHTML = '<span style="color:#999">Tidak ada kata kunci positif terdeteksi</span>';
            }
            
            
            if (data.highlight_neg && data.highlight_neg.length > 0) {
                negativeKeywords.innerHTML = data.highlight_neg.map(word => 
                    `<span class="keyword-tag">${word}</span>`
                ).join(' ');
            } else {
                negativeKeywords.innerHTML = '<span style="color:#999">Tidak ada kata kunci negatif terdeteksi</span>';
            }
            
            
            updateChart(data.confidence, data.sentiment);
            
        })
        .catch(error => {
            console.error('Error:', error);
            sentimentText.textContent = 'Error Analisis';
            sentimentText.style.color = '#ff1744';
            confidenceText.textContent = `Error: ${error.message}`;
        })
        .finally(() => {
            
            loader.style.display = 'none';
            analyzeBtn.disabled = false;
            analyzeBtn.textContent = 'Analisis Sentimen';
        });
    }
    
    function updateChart(confidence, sentiment) {
        const positiveValue = sentiment === 'Positif' ? confidence : 100 - confidence;
        const negativeValue = sentiment === 'Negatif' ? confidence : 100 - confidence;
        
        if (sentimentChart) {
            sentimentChart.data.datasets[0].data = [positiveValue, negativeValue];
            sentimentChart.update();
        } else {
            sentimentChart = new Chart(ctx, {
                type: 'doughnut',
                data: {
                    labels: ['Positif', 'Negatif'],
                    datasets: [{
                        data: [positiveValue, negativeValue],
                        backgroundColor: [
                            'rgba(0, 200, 83, 0.8)',
                            'rgba(255, 23, 68, 0.8)'
                        ],
                        borderWidth: 0
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: {
                            position: 'bottom',
                            labels: {
                                font: {
                                    family: 'Poppins',
                                    size: 12
                                },
                                padding: 20
                            }
                        },
                        tooltip: {
                            callbacks: {
                                label: function(context) {
                                    return `${context.label}: ${context.parsed}%`;
                                }
                            }
                        }
                    },
                    cutout: '65%'
                }
            });
        }
    }
    
    
    const exampleReviews = [
        "Aku suka banget sama ini. Cuma ini cleanser yang cocok buat aku. Aku udah sering banget gonta-ganti cleanser karena wajahku yang penuh jerawat. Aku udah coba yang low-end dan high-end sekalipun tapi tetap gak ada yang sebagus ini. Karena produknya gentle jadi gak bikin iritasi diwajah.",
        "Walaupun produknya mengklaim dapat digunakan sebagai makeup removal, aku tetap gak menggunakannya sebagai makeup removal. Tapi sebagai pencuci muka, iya. Karena sangat lembut. Awal pemakaian agak kaget, karena tidak berbusa sama sekali. Gak bikin breakout what soever.",
        "Awalnya sih bagus, tapi setelah pemakaian seminggu muncul jerawat baru di dagu. Harganya mahal banget untuk hasil yang mengecewakan. Parfumnya juga terlalu kuat sampai bikin pusing."
    ];
    
    
    document.querySelectorAll('.keyword-tag').forEach(tag => {
        tag.addEventListener('click', function() {
            reviewInput.value = `Produk ini ${this.textContent} untuk kulitku. `;
            reviewInput.focus();
        });
    });
});