# Inventaire statique des stratégies — 22 novembre 2026

42 classes directement dérivées de `IStrategy`, extraites par AST sans importer les dépendances. Les classes dérivées d’une autre stratégie ne sont pas comptées ici. Une présence dans le dépôt ne démontre aucune rentabilité.

| Classe | Bougies | Short déclaré | Interface | Profil rack | Source |
|---|---|---|---|---|---|
| AlmgrenChrissStrategy | 15m | True | hérité | bibliothèque | [AlmgrenChrissStrategy.py](../components/freqtrade/strategies/AlmgrenChrissStrategy.py) |
| Bandtastic | 15m | hérité | 3 | bibliothèque | [Bandtastic.py](../components/freqtrade/strategies/Bandtastic.py) |
| BreakEven | 5m | hérité | hérité | bibliothèque | [BreakEven.py](../components/freqtrade/strategies/BreakEven.py) |
| CnStrongTrendStrategy | 15m | hérité | 3 | bibliothèque | [CnStrongTrendStrategy.py](../components/freqtrade/strategies/CnStrongTrendStrategy.py) |
| CnTrendPullbackStrategy | 5m | hérité | 3 | bibliothèque | [CnTrendPullbackStrategy.py](../components/freqtrade/strategies/CnTrendPullbackStrategy.py) |
| CustomStoplossWithPSAR | 1h | hérité | hérité | bibliothèque | [CustomStoplossWithPSAR.py](../components/freqtrade/strategies/CustomStoplossWithPSAR.py) |
| Diamond | 5m | hérité | hérité | bibliothèque | [Diamond.py](../components/freqtrade/strategies/Diamond.py) |
| FixedRiskRewardLoss | hérité | hérité | hérité | bibliothèque | [FixedRiskRewardLoss.py](../components/freqtrade/strategies/FixedRiskRewardLoss.py) |
| FreqaiCpuStrategy | 15m | False | 3 | bibliothèque | [FreqaiCpuStrategy.py](../components/freqtrade/strategies/FreqaiCpuStrategy.py) |
| GenesisMicro | 1h | False | 3 | bibliothèque | [GenesisMicro.py](../components/freqtrade/strategies/GenesisMicro.py) |
| GenesisRelic | 15m | False | 3 | bibliothèque | [GenesisRelic.py](../components/freqtrade/strategies/GenesisRelic.py) |
| GodStra | 12h | hérité | hérité | bibliothèque | [GodStra.py](../components/freqtrade/strategies/GodStra.py) |
| Heracles | 4h | hérité | hérité | bibliothèque | [Heracles.py](../components/freqtrade/strategies/Heracles.py) |
| HourBasedStrategy | 1h | hérité | hérité | bibliothèque | [HourBasedStrategy.py](../components/freqtrade/strategies/HourBasedStrategy.py) |
| HumanConfluenceStrategy | 15m | False | 3 | bibliothèque | [HumanConfluenceStrategy.py](../components/freqtrade/strategies/HumanConfluenceStrategy.py) |
| IchiV1Research | 15m | False | 3 | ichi-v1 | [IchiV1Research.py](../components/freqtrade/strategies/IchiV1Research.py) |
| InformativeSample | 5m | hérité | hérité | bibliothèque | [InformativeSample.py](../components/freqtrade/strategies/InformativeSample.py) |
| MatrixBugScalper | 1m | False | 3 | bibliothèque | [MatrixBugScalper.py](../components/freqtrade/strategies/MatrixBugScalper.py) |
| MultiMa | 4h | hérité | hérité | bibliothèque | [MultiMa.py](../components/freqtrade/strategies/MultiMa.py) |
| PatternRecognition | 1d | hérité | hérité | bibliothèque | [PatternRecognition.py](../components/freqtrade/strategies/PatternRecognition.py) |
| PowerTower | 5m | hérité | 3 | bibliothèque | [PowerTower.py](../components/freqtrade/strategies/PowerTower.py) |
| QuantCoreBaseline | 15m | False | 3 | baseline | [QuantCoreBaseline.py](../components/freqtrade/strategies/QuantCoreBaseline.py) |
| QuantCoreBounceResearch | 5m | False | 3 | bibliothèque | [QuantCoreBounceResearch.py](../components/freqtrade/strategies/QuantCoreBounceResearch.py) |
| RSIBollingerStrategy | 15m | False | 3 | bibliothèque | [RSIBollingerStrategy.py](../components/freqtrade/strategies/RSIBollingerStrategy.py) |
| Strategy001 | 5m | hérité | hérité | bibliothèque | [Strategy001.py](../components/freqtrade/strategies/Strategy001.py) |
| Strategy001_custom_exit | 5m | hérité | hérité | bibliothèque | [Strategy001_custom_exit.py](../components/freqtrade/strategies/Strategy001_custom_exit.py) |
| Strategy002 | 5m | hérité | hérité | bibliothèque | [Strategy002.py](../components/freqtrade/strategies/Strategy002.py) |
| Strategy003 | 5m | hérité | hérité | bibliothèque | [Strategy003.py](../components/freqtrade/strategies/Strategy003.py) |
| Strategy004 | 5m | hérité | hérité | bibliothèque | [Strategy004.py](../components/freqtrade/strategies/Strategy004.py) |
| Strategy005 | 5m | hérité | 3 | bibliothèque | [Strategy005.py](../components/freqtrade/strategies/Strategy005.py) |
| SuperTrendImproved | 1h | False | 3 | bibliothèque | [SuperTrendImproved.py](../components/freqtrade/strategies/SuperTrendImproved.py) |
| Supertrend | 1h | hérité | hérité | bibliothèque | [Supertrend.py](../components/freqtrade/strategies/Supertrend.py) |
| SwingHighToSky | 15m | hérité | 3 | bibliothèque | [SwingHighToSky.py](../components/freqtrade/strategies/SwingHighToSky.py) |
| TWAPStrategy | 15m | True | hérité | bibliothèque | [TWAPStrategy.py](../components/freqtrade/strategies/TWAPStrategy.py) |
| TrendRetracementATR | 15m | False | 3 | bibliothèque | [TrendRetracementATR.py](../components/freqtrade/strategies/TrendRetracementATR.py) |
| TrendRiderStrategy | 1h | False | 3 | bibliothèque | [TrendRiderStrategy.py](../components/freqtrade/strategies/TrendRiderStrategy.py) |
| UniversalMACD | 5m | hérité | 3 | bibliothèque | [UniversalMACD.py](../components/freqtrade/strategies/UniversalMACD.py) |
| hlhb | 4h | hérité | hérité | bibliothèque | [hlhb.py](../components/freqtrade/strategies/hlhb.py) |
| mabStra | 4h | hérité | hérité | bibliothèque | [mabStra.py](../components/freqtrade/strategies/mabStra.py) |
| MultiTimeframeRsiStrategy | 5m | hérité | 3 | bibliothèque | [multi_tf.py](../components/freqtrade/strategies/multi_tf.py) |
| SampleStrategy | 5m | hérité | 3 | bibliothèque | [sample_strategy.py](../components/freqtrade/strategies/sample_strategy.py) |
| StratyxAdaptedStrategy | 1h | hérité | hérité | bibliothèque | [stratyx_adapted_strategy.py](../components/freqtrade/strategies/stratyx_adapted_strategy.py) |
