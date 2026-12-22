package com.riwi.evolvia.config;

import com.riwi.evolvia.domain.SafetyRulesEngine;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class SafetyEngineConfiguration {
	@Bean
	public SafetyRulesEngine safetyRulesEngine() {
		return new SafetyRulesEngine();
	}
}
