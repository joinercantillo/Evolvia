package com.riwi.evolvia.infrastructure.config;

import com.riwi.evolvia.infrastructure.security.InternalApiKeyInterceptor;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

@Configuration
public class InternalApiWebConfig implements WebMvcConfigurer {
	private final InternalApiKeyInterceptor interceptor;

	public InternalApiWebConfig(InternalApiKeyInterceptor interceptor) {
		this.interceptor = interceptor;
	}

	@Override
	public void addInterceptors(InterceptorRegistry registry) {
		registry.addInterceptor(interceptor).addPathPatterns("/internal/**");
	}
}
