package com.GiaHuyGas;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

import java.util.TimeZone;

@SpringBootApplication
public class GiaHuyGasApplication {

    public static void main(String[] args) {
        // Postgres không nhận múi giờ "Asia/Saigon" của JVM trên Windows, nên luôn chạy UTC.
        TimeZone.setDefault(TimeZone.getTimeZone("UTC"));
        SpringApplication.run(GiaHuyGasApplication.class, args);
    }
}
